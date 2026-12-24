# 1. Treat a printed page as a branch

Status: accepted, 2026-12-24

## Context

Paper goes out, records keep changing, paper comes back. Scanning tools overwrite the records or create new ones, so one side always loses.

## Decision

Printing stores a frozen copy of the table under the page's id. A returning page is merged cell by cell: base is the printed copy, theirs is the ink, ours is the record now. A blank cell means no change. Conflicts block the merge until a person picks a side. Context the volunteer read that has since changed is shown, and never blocks.

## Consequences

- Photographing a page twice is harmless: the second merge finds every value already there.
- Printed copies must be kept for as long as pages may return.
- Paper can only add. Clearing a printed tick or a note needs the screen.
