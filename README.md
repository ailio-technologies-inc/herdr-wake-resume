# herdr-wake-resume

When you close your laptop lid while Claude Code is working, it stops with "API Error: Your computer went to sleep mid-response" and waits for you to type something. This watches for the Mac waking up and types "continue" into each [Herdr](https://herdr.dev) agent that sleep cut off, so the work carries on by itself. It works with the Herdr desktop app and with herdr in the terminal.

<p align="center"><img src="screenshots/demo.gif" width="760" alt="herdr in the terminal: Claude is working, the Mac sleeps, Claude stops on the sleep error after the wake, and wake-resume types continue so it finishes"></p>

It only touches agents that were working when the Mac went to sleep and have since stopped on that error or on a network error. It leaves an agent alone when it:

- kept going or recovered by itself after the wake
- finished its turn before or during the sleep
- is waiting on a question or a permission prompt
- has already been resumed, by you or by an earlier wake

It acts once the Mac is properly awake: the network is up and you have pressed a key or touched the trackpad since. The short wakes a Mac does on its own overnight don't count. After a wake it gives agents up to two minutes to recover by themselves before it decides.

## The Herdr app

```sh
git clone https://github.com/ailio-technologies-inc/herdr-wake-resume
sh herdr-wake-resume/install.sh
```

That copies the mod to `~/.config/herdr-app/mods/wake-resume` and starts the watcher as a LaunchAgent, which macOS starts again at every login. The watcher talks to the app's terminals through `hc`, so it works with the Herdr window closed. It's plain `sh` and doesn't need Node.

Open the command palette and pick "Wake resume…" to turn it on or off, see what it did after each wake, run a check now, or open the settings.

<p align="center"><img src="screenshots/dialog.png" width="540" alt="The Wake resume dialog: on, with each wake and the agents it resumed listed under it"></p>

## herdr in the terminal

```sh
herdr plugin install ailio-technologies-inc/herdr-wake-resume
herdr plugin action invoke ailio.wake-resume.install
```

The second line turns the watcher on. It looks at every running herdr session, so agents in `herdr --session work` are covered as well as the default one. If you also use the app, one watcher handles both.

The plugin adds three actions: "Wake resume: status" opens the popup below, "check now" resumes anything cut off right away, and "turn on" starts the watcher. In the popup, `t` turns it on or off, `c` checks now and `q` closes it. To bind the popup to a key, add this to `~/.config/herdr/config.toml`:

```toml
[[keys.command]]
key = "prefix+w"
type = "plugin_action"
command = "ailio.wake-resume.open"
description = "wake resume"
```

<p align="center"><img src="screenshots/tui-panel.png" width="640" alt="The Wake resume popup in herdr: on, with each wake and what it resumed"></p>

## Settings

The settings file is `~/.config/herdr-wake-resume/config`. "Settings" in the dialog opens it, or run `wake-resume config` for its path. Every line is optional:

```sh
MESSAGE="continue"   # what to type into a cut-off agent
NOTIFY=1             # show a macOS notification after resuming (0: don't)
WAIT_IDLE=120        # seconds to let agents recover on their own first
REQUIRE_INPUT=1      # wait for a key press or click after waking (0: don't)
PATTERN='...'        # more error text that counts as cut off (grep -E)
```

The watcher reads the file when it starts. After changing it, turn the watcher off and on again in the dialog, or run `wake-resume install`.

## `wake-resume`

`install.sh --link` puts the script in `~/.local/bin`.

```
wake-resume install       start the watcher now and at every login
wake-resume uninstall     stop it and remove it
wake-resume status        whether it's running, and what it last did
wake-resume log           everything it has done
wake-resume check         look for cut-off agents now (--dry-run: only say)
```

The log is in `~/.local/state/herdr-wake-resume/log`.

## How it knows

Every 15 seconds the watcher notes which agents are working. A gap of more than 45 seconds between two of those checks means the Mac was asleep, and the list from just before the gap says who was working. It also includes any Claude session that shows the sleep error and stopped after the sleep began, in case one started in those last 15 seconds.

An agent counts as cut off when the error is on its screen and nothing from the agent came after it. That's Claude Code's sleep message, or a network error such as `Connection error`, `ECONNRESET` or `fetch failed`. In the app, typing goes through `hc send`, which waits if you have a half-typed message in that terminal. In the terminal version it goes through `herdr agent prompt`, which won't type into an agent that's showing a question.

herdr in the terminal doesn't say when an agent stopped, so there only the agents on the list from before the sleep are candidates.

## Uninstall

```sh
wake-resume uninstall
rm -rf ~/.config/herdr-app/mods/wake-resume
herdr plugin uninstall ailio.wake-resume
```

Settings and the log stay in `~/.config/herdr-wake-resume` and `~/.local/state/herdr-wake-resume` until you delete them.

## License

MIT
