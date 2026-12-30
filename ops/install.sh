#!/usr/bin/env bash
# Installs the hourly check on the homelab. Run it again to change the site or the script.
#   ops/install.sh <site-url> [ssh-target]
# Alerts are optional: put ALERT_URL=https://... in ~/inkmerge-watch/env on the server (mode 600).
set -euo pipefail
site="${1:?usage: install.sh <site-url> [ssh-target]}"
target="${2:-franciscodlx@nitro-lab}"
[[ "$site" =~ ^https://[a-z0-9.-]+/?$ ]] || { echo "Not a site address: $site"; exit 1; }
cd "$(dirname "$0")"

ssh "$target" 'umask 077; mkdir -p ~/inkmerge-watch; cat > ~/inkmerge-watch/watch.sh; chmod 700 ~/inkmerge-watch/watch.sh; touch ~/inkmerge-watch/env' <watch.sh

# shellcheck disable=SC2087 # $site expands here on purpose; it was checked above
ssh "$target" bash -s <<REMOTE
set -euo pipefail
cat > ~/inkmerge-watch/run.sh <<'RUN'
#!/usr/bin/env bash
cd ~/inkmerge-watch
set -a; . ./env; set +a
# Every query keeps the database awake for 5 minutes, and the free plan counts them. ADR 0008.
[ \$((10#\$(date -u +%H) % 6)) -eq 0 ] || export PAGE_ONLY=1
STATE_FILE=state ./watch.sh '$site' >>log 2>&1
tail -n 2000 log >log.new && mv log.new log
RUN
chmod 700 ~/inkmerge-watch/run.sh
# Only our own line is replaced; anything else in the crontab stays.
{ crontab -l 2>/dev/null | grep -v 'inkmerge-watch' || true; echo '17 * * * * \$HOME/inkmerge-watch/run.sh'; } | crontab -
~/inkmerge-watch/run.sh
tail -n 1 ~/inkmerge-watch/log
crontab -l | grep inkmerge-watch
REMOTE
