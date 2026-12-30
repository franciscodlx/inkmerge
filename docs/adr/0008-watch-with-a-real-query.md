# 8. Watch the app with a real query

Status: accepted, 2026-12-29

## Context

The free plan pauses a backend unused for 7 days, a visit does not wake it, and judging lasts about four weeks. The obvious checks do not help: the page is static, so it answers with the backend paused, and the backend's own `/health` did not move the `LastUsedAt` date that Amplify reports.

## Decision

- `/api/health` runs `pulse()`, a function that only returns the time, through the Data API and Postgres. It answers 200 only when that works. It needs no account, touches no table and says nothing about anybody.
- `ops/watch.sh` checks the page and that route, tries three times, and alerts once when the state changes. An alert that fails to send is tried again.
- nitro-lab checks the page every hour and the database every 6 hours. GitHub Actions runs the full script twice a day, because a watcher that is down cannot say so, and GitHub emails the owner when it fails.

## Consequences

- The check cannot resume a paused backend: that needs AWS credentials, which we do not leave on the homelab. The alert carries the command.
- The site's address is written in `watch.yml` and given to `install.sh`. Both change when production is live.
- A dead database can go unnoticed for up to 6 hours. A dead page, for one.

## Changed the same day: fewer queries

The database was first queried every hour. The free plan gives 100 BCU-hours a month and pauses the backend when they run out, with no way to resume it that month. An idle database sleeps after 5 minutes, so 28 checks a day could spend up to 80 BCU-hours if each one runs at the maximum of 1 BCU: a watcher able to cause the outage it watches for. Six checks a day spend 17 at most.
