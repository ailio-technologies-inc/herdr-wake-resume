// Wake resume: after the Mac wakes, type "continue" into the agents that sleep
// cut off mid-turn. The watching is done by `wake-resume`, a POSIX sh script
// next to this file that runs as a LaunchAgent, so it works with the window
// closed. This dialog turns it on and off and shows what it has done.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, exec, theme, props, closeOverlay, appHome, checking } from "herdr";

const cli = () => `${appHome()}/mods/wake-resume/wake-resume`;
const REFRESH_MS = 4000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1h 12m", "4m", "40s". */
function span(s) {
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

/** A log line as { when, kind, text }: kind is ok, skip, wake, info or error. */
function parse(line) {
  const m = line.match(/^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d):\d\d (.*)$/);
  if (!m) return null;
  const [, y, mo, d, hm, msg] = m;
  const today = new Date();
  const same = Number(y) === today.getFullYear() && Number(mo) === today.getMonth() + 1 && Number(d) === today.getDate();
  const when = same ? hm : `${MONTHS[Number(mo) - 1]} ${Number(d)}, ${hm}`;
  let r;
  if ((r = msg.match(/^(?:resumed|would resume) \S+ \((.*)\)$/))) {
    return { when, kind: "ok", text: msg.startsWith("would") ? `Would resume ${r[1]}` : `Resumed ${r[1]}` };
  }
  if ((r = msg.match(/^\S+ (.*), left alone \((.*)\)$/))) {
    const why = { "still working": "kept going on its own", "is waiting on a question": "waiting for you",
      "stopped before the sleep": "had already stopped", "stopped without a cut-off error": "had finished" }[r[1]] ?? r[1];
    return { when, kind: "skip", text: `${r[2]} · ${why}` };
  }
  if ((r = msg.match(/^woke after (\d+)s asleep; (\d+) agents? were working/))) {
    const n = Number(r[2]);
    return { when, kind: "wake", text: `Woke after ${span(Number(r[1]))} asleep · ${n === 0 ? "nothing" : n === 1 ? "1 agent" : `${n} agents`} working` };
  }
  if ((r = msg.match(/^(\S+): typing failed \((.*)\)$/))) return { when, kind: "error", text: `${r[2]}: couldn't type into it` };
  if ((r = msg.match(/^(\S+) is gone$/))) return { when, kind: "skip", text: `${r[1]} closed before it could be resumed` };
  if (msg.startsWith("watching")) return { when, kind: "info", text: "Watcher started" };
  if (msg.startsWith("installed")) return { when, kind: "info", text: "Turned on" };
  if (msg.startsWith("uninstalled")) return { when, kind: "info", text: "Turned off" };
  return { when, kind: "info", text: msg };
}

export default class WakeResume extends View {
  init(_props, cx) {
    this.on = null;
    this.events = [];
    this.note = null;
    this.busy = false;
    this.handle = cx.focus_handle();
    this.handle.focus();
    cx.timer.after(300, () => this.handle.focus());
    if (checking()) return;
    cx.spawn(async (cx) => { await this.load(); cx.notify(); });
    cx.timer.every(REFRESH_MS, (cx) => cx.spawn(async (cx) => { await this.load(); cx.notify(); }));
  }

  async load() {
    try {
      const r = await exec(cli(), ["running"]);
      this.on = r.code === 0;
      const log = await exec(cli(), ["recent", "60"]);
      // Each wake with what it did under it, newest wake first. The watcher's
      // own starts are noise; "Turned on" and "Turned off" stay.
      const groups = [];
      for (const e of log.stdout.split("\n").map(parse).filter(Boolean)) {
        if (e.text === "Watcher started") continue;
        if (e.kind === "wake" || e.kind === "info" || !groups.length) groups.push({ head: e, items: [] });
        else groups[groups.length - 1].items.push(e);
      }
      this.events = groups.reverse();
    } catch (e) {
      this.note = String(e?.message ?? e);
    }
  }

  async act(args, cx, done) {
    if (this.busy) return;
    this.busy = true; this.note = null; cx.notify();
    try {
      const r = await exec(cli(), args);
      if (r.code !== 0) this.note = (r.stderr || r.stdout).trim() || `wake-resume ${args[0]} exited ${r.code}`;
      else if (done) this.note = done(r.stdout.trim());
    } catch (e) { this.note = String(e?.message ?? e); }
    this.busy = false;
    await this.load();
    cx.notify();
  }

  toggle(cx) { this.act([this.on ? "uninstall" : "install"], cx); }

  check(cx) {
    this.act(["check"], cx, (out) => {
      const n = out.split("\n").filter((l) => l.startsWith("resumed")).length;
      return n === 0 ? "Nothing is cut off right now." : n === 1 ? "Resumed 1 agent." : `Resumed ${n} agents.`;
    });
  }

  settings() {
    this.dismiss();
    run("tab.new", { name: "Wake resume settings", argv: ["sh", "-c", 'exec ${EDITOR:-vi} "$("$0" config)"', cli()] });
  }

  dismiss() { if (props()?.overlay) closeOverlay(props().overlay); }

  onKey(e, cx) {
    if (e.modifiers.control || e.modifiers.platform) return;
    if (e.key === "escape") this.dismiss();
    else if (e.key === "space" || e.key === "enter") this.toggle(cx);
    else if (e.key === "c") this.check(cx);
    else if (e.key === "s") this.settings();
  }

  button(t, id, text, onClick, strong = false) {
    return div().id(id).px(10).h(26).flex_none().rounded(6).flex().items_center().text_size(12)
      .bg(strong ? t.accent : t.raised).text_color(strong ? t.accent_foreground : t.foreground)
      .when(!strong, (el) => el.border_1().border_color(t.border).hover((s) => s.bg(t.hover)))
      .when(this.busy, (el) => el.opacity(0.6))
      .on_click((_e, cx) => onClick(cx)).child(text);
  }

  group(t, g, i) {
    const head = h_flex().min_h(26).px(10).gap(10).items_center()
      .child(div().w(16).flex_none().text_size(12).text_color(g.head.kind === "wake" ? t.muted : t.dim)
        .child(g.head.kind === "wake" ? "☾" : "·"))
      .child(div().flex_1().min_w(0).truncate().text_size(12.3)
        .text_color(g.head.kind === "wake" ? t.foreground : t.muted).child(g.head.text))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(g.head.when));
    const item = (e, j) => h_flex().id(`ev-${i}-${j}`).min_h(24).pl(36).pr(10).gap(8).items_center()
      .child(div().w(12).flex_none().text_size(11.5)
        .text_color(e.kind === "ok" ? t.accent : e.kind === "error" ? t.blocked : t.dim)
        .child(e.kind === "ok" ? "↻" : e.kind === "error" ? "!" : "–"))
      .child(div().flex_1().min_w(0).truncate().text_size(12)
        .text_color(e.kind === "ok" ? t.foreground : e.kind === "error" ? t.blocked : t.dim).child(e.text));
    return v_flex().id(`g-${i}`).flex_none().when(i > 0, (el) => el.mt(6))
      .child(head).children(g.items.map(item));
  }

  render() {
    const t = theme();
    const on = this.on;

    const header = h_flex().px(16).pt(16).pb(12).gap(12).items_center().flex_none()
      .child(image("mods/wake-resume/icons/moon.svg").size(22).flex_none())
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Wake resume"))
        .child(div().text_size(11.5).text_color(t.dim)
          .child("After the Mac wakes, types “continue” into agents that sleep cut off.")));

    const state = h_flex().mx(12).px(12).py(10).gap(10).rounded(8).items_center().flex_none().bg(t.raised)
      .child(div().w(8).h(8).rounded(4).flex_none().bg(on ? t.accent : t.dim))
      .child(v_flex().flex_1().min_w(0).gap(1)
        .child(div().text_size(12.8).text_color(t.foreground)
          .child(on === null ? "Checking…" : on ? "On" : "Off"))
        .child(div().text_size(11).text_color(t.dim).child(on
          ? "Watching in the background, even with this window closed."
          : "Turn it on to resume agents after the Mac wakes.")))
      .when(on !== null, (el) => el.child(this.button(t, "toggle", on ? "Turn off" : "Turn on", (cx) => this.toggle(cx), !on)));

    const list = this.events.length
      ? v_flex().px(2).children(this.events.map((g, i) => this.group(t, g, i)))
      : div().px(12).py(10).text_size(12).text_color(t.dim)
        .child(on ? "Nothing yet. What it does after the next wake shows here." : "Nothing yet.");

    const body = v_flex().flex_1().min_h(0).pt(12)
      .child(div().px(16).pb(4).text_size(11).text_color(t.dim).child("Recent"))
      .child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().px(4).child(list));

    const footer = v_flex().flex_none().mt(6)
      .child(div().h(1).mx(6).bg(t.border))
      .when(Boolean(this.note), (el) => el.child(div().px(16).pt(8).text_size(11.5).text_color(t.muted).child(this.note)))
      .child(h_flex().px(12).py(10).gap(8).items_center()
        .child(this.button(t, "check", "Check now", (cx) => this.check(cx)))
        .child(this.button(t, "settings", "Settings", () => this.settings()))
        .child(div().flex_1())
        .child(div().text_size(11).text_color(t.dim).child("Esc to close")));

    return v_flex().id("wake-resume").size_full().bg(t.popover).text_size(12.8)
      .track_focus(this.handle).on_key_down((e, cx) => this.onKey(e, cx))
      .child(header).child(state).child(body).child(footer);
  }
}
