#!/bin/sh
# Open the Wake resume popup over the focused pane.
exec "${HERDR_BIN_PATH:-herdr}" plugin pane open --plugin ailio.wake-resume --entrypoint panel --focus >/dev/null
