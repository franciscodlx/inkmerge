# 4. Run on Amplify; use the homelab only to watch it

Status: accepted, 2026-12-29. The deployment itself is iteration 4

## Context

The competition requires the live app on AWS Amplify, on the free Basic plan. That plan [pauses a backend unused for 7 days](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md), a visit does not wake it, and judging lasts about four weeks.

## Decision

Host the site, Postgres, sign-in and Data API on Amplify (Gen 3), with row-level security per team. The homelab (nitro-lab) runs one scheduled check that goes through the real demo, keeps the backend in use, and alerts when it fails. It serves no traffic.

## Consequences

- The homelab can be down without affecting the app.
- Usage must stay under 100 BCU-hours and 5 vCPU-hours a month. We will measure both and report them in the article.
