#!/bin/sh
# Install wake-resume: copy the mod into the Herdr app and start the watcher.
#   sh install.sh          install and turn it on
#   sh install.sh --link   also put `wake-resume` in ~/.local/bin
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
APP=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
DEST="$APP/mods/wake-resume"

mkdir -p "$DEST/icons"
cp "$HERE/mods/wake-resume/main.js" "$HERE/mods/wake-resume/mod.json" "$HERE/mods/wake-resume/wake-resume" "$DEST/"
cp "$HERE/mods/wake-resume/icons/"*.svg "$DEST/icons/"
chmod +x "$DEST/wake-resume"
echo "Copied the mod to $DEST"

if command -v herdr-app >/dev/null 2>&1; then
  herdr-app check "$DEST" >/dev/null 2>&1 && echo "Herdr loads it: open the palette and pick \"Wake resume…\"" \
    || echo "herdr-app check didn't pass; run: herdr-app check \"$DEST\""
fi

sh "$DEST/wake-resume" install

if [ "${1:-}" = --link ]; then
  mkdir -p "$HOME/.local/bin"
  ln -sf "$DEST/wake-resume" "$HOME/.local/bin/wake-resume"
  echo "Linked ~/.local/bin/wake-resume"
fi
