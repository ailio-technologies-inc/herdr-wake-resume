# herdr-wake-resume

When you close your laptop lid while Claude Code is working, it stops with "API Error: Your computer went to sleep mid-response" and waits for you to type something. This watches for the Mac waking up and types "continue" into each [Herdr](https://herdr.dev) agent that sleep cut off, so the work carries on by itself.

<p align="center"><img src="screenshots/dialog.png" width="540" alt="The Wake resume dialog: on, with each wake and the agents it resumed listed under it"></p>

It only touches agents that were working when the Mac went to sleep and have since stopped on that error or on a network error. It leaves an agent alone when it:

- kept going or recovered by itself after the wake
- finished its turn before or during the sleep
- is waiting on a question or a permission prompt
- has already been resumed, by you or by an earlier wake

It acts once the Mac is properly awake: the network is up and you have pressed a key or touched the trackpad since. The short wakes a Mac does on its own overnight don't count. After a wake it gives agents up to two minutes to recover by themselves before it decides.

## Install

```sh
git clone https://github.com/ailio-technologies-inc/herdr-wake-resume
sh herdr-wake-resume/install.sh
```

That copies the mod to `~/.config/herdr-app/mods/wake-resume` and starts the watcher as a LaunchAgent, which macOS starts again at every login. The watcher talks to Herdr's terminals through `hc`, so it works with the Herdr window closed. It's plain `sh` and doesn't need Node.

In the app, open the command palette and pick "Wake resume…" to turn it on or off, see what it did after each wake, run a check now, or open the settings.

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

An agent counts as cut off when the error is on its screen and nothing from the agent came after it. That's Claude Code's sleep message, or a network error such as `Connection error`, `ECONNRESET` or `fetch failed`. Typing goes through `hc send`, which waits if you have a half-typed message in that terminal.

## Uninstall

```sh
wake-resume uninstall
rm -rf ~/.config/herdr-app/mods/wake-resume
```

Settings and the log stay in `~/.config/herdr-wake-resume` and `~/.local/state/herdr-wake-resume` until you delete them.

## License

MIT
