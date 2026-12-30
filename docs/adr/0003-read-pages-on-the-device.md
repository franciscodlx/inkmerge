# 3. Read the page on the device

Status: accepted, 2026-12-24

## Context

Pages carry names, addresses and diets. Server-side reading would send all of it, cost compute from the free plan, and need a good connection.

## Decision

Find codes (ZXing in WebAssembly), straighten the page and detect ink in the browser. Ink is measured as area darker than the paper right around it ([ADR 9](0009-compare-with-the-paper-around.md)). Between "clearly blank" and "clearly marked" there is an "unsure" band that a person settles.

## Consequences

- A browser test fails if reading a page sends anything out.
- Ticks need no AI model, so the main flow works without one and costs nothing per page.
- The ZXing file is served from our own origin instead of the library's default CDN.
