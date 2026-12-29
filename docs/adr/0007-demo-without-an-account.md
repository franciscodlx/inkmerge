# 7. The demo needs no account and no backend

Status: accepted, 2026-12-29

## Context

The roadmap planned a private demo space per visitor. Amplify Gen 3 sign-in has no anonymous users, and invented accounts would fill the user list. On the free plan the backend can also be paused.

## Decision

Without an account, records and pages stay in the visitor's browser. Signing in opens a team, whose records live in Postgres behind row-level security. Both are a `Space` with the same two ports, so the rest of the app does not know which one it has.

Sign-in uses Amplify's Managed Sign-in Page, which includes password reset and Spanish. People join a team by a link; its code travels after the `#`, so it never reaches a server log.

## Consequences

- Visitors are separated because nothing they do leaves their browser, and the demo works while the backend is down.
- The sign-in page does not carry our design.
- Email addresses are not verified: the free plan sends 100 auth emails a day, and a judge should not wait for one. Nothing is granted on the strength of an address.
- Anyone with a team's link can join. Replacing a link and removing people are pending.
