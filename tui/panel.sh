#!/bin/sh
# The herdr popup: whether wake-resume is on, and what it did after each wake.
# Keys: t turns it on or off, c checks now, q or Esc closes.

set -u
ROOT="${HERDR_PLUGIN_ROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
CLI="$ROOT/mods/wake-resume/wake-resume"
MSG=

E=$(printf '\033')
B="${E}[1m"; D="${E}[2m"; R="${E}[0m"; G="${E}[38;5;71m"; Y="${E}[38;5;179m"; ACC="${E}[38;5;75m"

# The log, newest wake first, each with what it did under it.
recent() {
  "$CLI" recent 40 | awk -v d="$D" -v r="$R" -v g="$G" -v y="$Y" '
    function when(s) { return substr(s, 12, 5) }
    {
      t = $1 " " $2; m = $0; sub(/^[^ ]+ [^ ]+ /, "", m)
      if (m ~ /^woke after/) {
        s = m; sub(/^woke after /, "", s); sub(/s asleep.*/, "", s); s += 0
        n = m; sub(/.*; /, "", n); sub(/ agents? were working.*/, "", n)
        h = s >= 3600 ? int(s / 3600) "h " int((s % 3600) / 60) "m" : s >= 60 ? int(s / 60) "m" : s "s"
        line[++k] = sprintf("%s☾%s %-52s %s", y, r, "Woke after " h " asleep · " n " working", d when(t) r)
      } else if (m ~ /^(resumed|would resume) /) {
        w = m; sub(/^[^(]*\(/, "", w); sub(/\)$/, "", w)
        line[++k] = sprintf("   %s↻%s Resumed %s", g, r, w)
      } else if (m ~ /left alone/) {
        w = m; sub(/^[^(]*\(/, "", w); sub(/\)$/, "", w)
        why = m; sub(/^[^ ]+ /, "", why); sub(/, left alone.*/, "", why)
        sub(/^is /, "", why); sub(/^still working$/, "kept going on its own", why)
        sub(/^stopped without a cut-off error$/, "had finished", why); sub(/^stopped before the sleep$/, "had already stopped", why)
        line[++k] = sprintf("   %s– %s · %s%s", d, w, why, r)
      } else if (m ~ /^installed/) line[++k] = sprintf("%s· Turned on%s", d, r)
      else if (m ~ /^uninstalled/) line[++k] = sprintf("%s· Turned off%s", d, r)
      else next
      if (m ~ /^woke|^installed|^uninstalled/) start[k] = 1
    }
    END {
      # Print groups newest first, each group in its own order.
      g2 = k
      for (i = k; i >= 1; i--) if (start[i] || i == 1) {
        if (g2 < k) print ""
        for (j = i; j <= g2; j++) print line[j]
        g2 = i - 1
      }
    }' | head -n 11
}

# Build the screen first, then draw it in one go, so a refresh doesn't flicker.
render() {
  frame=$(draw)
  printf '%s[H%s[2J%s' "$E" "$E" "$frame"
}

draw() {
  printf ' %sAfter the Mac wakes, types “continue” into agents that sleep cut off.%s\n\n' "$D" "$R"
  if "$CLI" running; then
    printf ' %s●%s On %s· watching in the background%s\n\n' "$ACC" "$R" "$D" "$R"
  else
    printf ' %s●%s Off %s· press t to turn it on%s\n\n' "$D" "$R" "$D" "$R"
  fi
  out=$(recent)
  if [ -n "$out" ]; then printf '%s\n' "$out" | sed 's/^/ /'; else printf ' %sNothing yet.%s\n' "$D" "$R"; fi
  [ -n "$MSG" ] && printf '\n %s%s%s\n' "$Y" "$MSG" "$R"
  printf '\n %st%s turn on/off   %sc%s check now   %sq%s close' "$B" "$R$D" "$R$B" "$R$D" "$R$B" "$R$D"
  printf '%s' "$R"
}

OLD=$(stty -g)
cleanup() { stty "$OLD"; printf '%s[?25h' "$E"; }
trap cleanup EXIT
trap 'exit 0' INT TERM
printf '%s[?25l' "$E"
# Wait up to 2 s for a key, so the list stays current.
stty -icanon -echo min 0 time 20

while :; do
  render
  k=$(dd bs=1 count=1 2>/dev/null)
  case "$k" in
    t)
      if "$CLI" running; then "$CLI" uninstall >/dev/null; MSG="Turned off."
      else "$CLI" install >/dev/null && MSG="Turned on."; fi ;;
    c)
      n=$("$CLI" check | grep -c '^resumed')
      case $n in 0) MSG="Nothing is cut off right now." ;; 1) MSG="Resumed 1 agent." ;; *) MSG="Resumed $n agents." ;; esac ;;
    q|"$E") exit 0 ;;
  esac
done
