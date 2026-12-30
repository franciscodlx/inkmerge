# 12. Carry a page to a phone inside a code

Status: accepted, 2026-12-29

## Context

The demo keeps its pages in the browser that made them ([ADR 7](0007-demo-without-an-account.md)). People print from a computer and take photos with a phone, and the phone answered that it did not know the page. A visitor trying the demo would meet that on the most natural path.

## Decision

- **The page travels inside a QR code.** "Continue on your phone" packs the page (compressed JSON) into a link, after the `#`. Browsers do not send that part, so no server receives it, and the app removes it from the address on arrival.
- **The phone gets a copy, not a connection.** It starts from the rows as they were printed, and what it merges stays there. Live sharing is what teams are for.
- **A link is written by anybody.** It passes the same checks as stored data, plus a limit on rows, on the page's code and on its unpacked size. A list already in that browser is only replaced after a yes.
- **Up to 1,200 characters.** Beyond that the code is too dense to scan comfortably, and the app suggests a team instead.

Rejected: storing the page on a server for a few minutes. It would be a public place to write, it would wake the database for every visitor, and the demo would no longer keep its promise.

## Consequences

- Whoever photographs the code has the page, like whoever photographs the paper.
- A phone holds one page at a time from a list of several: opening the next one replaces it, after asking.
- A page with long texts does not fit.
- The link stays in the phone's camera or browser history, as any link does.
