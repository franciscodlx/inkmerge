# 6. Every write names the value it replaces

Status: accepted, 2026-12-29

## Context

A person can spend minutes checking a photographed page. Meanwhile a teammate can change the same record. A merge that was right when the review began would then erase that change, which is the very problem Inkmerge exists to solve.

## Decision

Every change goes through one database function, `write_cells`, from the office table and from a page alike. Each write carries the value its author saw. The function locks the rows in a fixed order, compares, and writes everything or nothing. Cells that moved come back, the review recalculates with the new value, and a choice made against the old value no longer counts.

The browser demo follows the same rule in `applyWrites`. One contract test runs against both.

## Consequences

- No realtime channel is needed for correctness. The window reloads the records when it comes back into focus, before printing and before a review.
- The Data API still lets a team member update `records.cells` directly. That stays inside their own team.
- Printed copies can be added but never changed or deleted: they are the base of the merge.
