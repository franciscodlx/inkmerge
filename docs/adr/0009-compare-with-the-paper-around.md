# 9. Compare ink with the paper right around it

Status: accepted, 2026-12-29

## Context

The reader judged each cell against one paper brightness for the whole cell. We photographed a simulated page in 27 bad ways, and 32 cells were read wrong without telling anybody. A shadow across a cell became a note, orange ink vanished, and a page bulging 4 mm marked the wrong boxes.

## Decision

- Estimate the paper at every point by filling in anything narrower than 4 mm (a morphological closing). Strokes disappear and shadow edges stay, so dividing by it cancels the light.
- Look for ink in the darkest of the three colours, not in grey.
- Accept a row dot only when it is seen whole. Half a dot at the edge of the search window gave a wrong correction.
- Keep the simulator as `pnpm eval:paper`, and publish its [report](../../evals/paper/REPORT.md), including 60 random combinations that were not used for tuning.

## Consequences

- In those 60 photos, invented cells went from 91 to 0. No cell was missed before or after.
- Reading takes about 0.3 s instead of 0.1 s on a laptop. Phones have not been measured.
- A shadow thinner than 4 mm, such as a pen lying on the page, still looks like ink. The reviewer sees the crop.
- Simulated photos are not paper. Real pages can still change these numbers.
