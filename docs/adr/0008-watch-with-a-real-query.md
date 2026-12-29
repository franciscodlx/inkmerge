# 8. Watch the app with a real query

Status: accepted, 2026-12-29

## Context

The free plan pauses a backend unused for 7 days, a visit does not wake it, and judging lasts about four weeks. The obvious checks do not help: the page is static, so it answers with the backend paused, and the backend's own `/health` did not move the `LastUsedAt` date that Amplify reports.

## Decision

- `/api/health` runs `pulse()`, a function that only returns the time, through the Data API and Postgres. It answers 200 only when that works. It needs no account, touches no table and says nothing about anybody.
- `ops/watch.sh` checks the page and that route, tries three times, and alerts once when the state changes. An alert that fails to send is tried again.
- nitro-lab runs it every hour. GitHub Actions runs the same script every 6 hours, because a watcher that is down cannot say so, and GitHub emails the owner when it fails.

## Consequences

- The check cannot resume a paused backend: that needs AWS credentials, which we do not leave on the homelab. The alert carries the command.
- The site's address is written in `watch.yml` and given to `install.sh`. Both change when production is live.
- The checks use a little of the free plan's monthly hours. We will report the measured amount.
