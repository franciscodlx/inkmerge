#!/usr/bin/env bash
# Checks that the public site and its database both work. Exits 1 when they do not.
#   ops/watch.sh <site-url>
# /api/health runs a query in Postgres, so each check also counts as use: the free plan pauses a
# backend that goes unused for 7 days, and a visit does not wake it. ADR 0008.
#   ALERT_URL    optional; receives a plain-text POST when the site goes down and when it comes back
#   STATE_FILE   optional; remembers the last result, so an outage alerts once and not every hour
#   PAGE_ONLY    optional; 1 leaves the database asleep. Ignored while the site is known to be down
#   RETRY_SECONDS  wait between the three attempts (default 20)
set -uo pipefail

site="${1:?usage: watch.sh <site-url>}"
site="${site%/}"
state_file="${STATE_FILE:-}"
body="$(mktemp)"
trap 'rm -f "$body"' EXIT

before=up
[ -n "$state_file" ] && [ -f "$state_file" ] && before="$(cat "$state_file")"

fetch() { curl -sS -m 25 -o "$body" -w '%{http_code}' "$1" 2>/dev/null; }

problem() {
  local code
  code="$(fetch "$site/")"
  [ "$code" = 200 ] || { echo "the page answers ${code}"; return; }
  grep -q 'Inkmerge' "$body" || { echo "the page is not Inkmerge"; return; }
  # Only the full check may say that a database is back.
  [ "${PAGE_ONLY:-}" = 1 ] && [ "$before" = up ] && return
  code="$(fetch "$site/api/health")"
  [ "$code" = 200 ] || { echo "the database check answers ${code}"; return; }
}

for attempt in 1 2 3; do
  found="$(problem)"
  [ -z "$found" ] && break
  [ "$attempt" -lt 3 ] && sleep "${RETRY_SECONDS:-20}"
done

now=up
[ -n "$found" ] && now=down
echo "$(date -u +%FT%TZ) $now${found:+: $found}"

alerted=true
if [ -n "${ALERT_URL:-}" ] && [ "$now" != "$before" ]; then
  message="Inkmerge is back."
  [ "$now" = down ] && message="Inkmerge is down: $found. If the backend is paused: aws amplifygen3 backend resume"
  curl -fsS -m 15 -o /dev/null -d "$message" "$ALERT_URL" || { echo "the alert was not delivered"; alerted=false; }
fi
# An alert that was not delivered is tried again next time.
[ -n "$state_file" ] && $alerted && echo "$now" >"$state_file"

[ "$now" = up ]
