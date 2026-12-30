# 10. Bring your own list, one page at a time

Status: accepted, 2026-12-29

## Context

The app only knew its example. A real organisation has a spreadsheet, with more rows than fit on a page and columns that nobody should print.

## Decision

- **CSV, read in the browser.** Every spreadsheet can save it. We accept commas, semicolons and tabs, and the older Windows alphabet. Columns marked "Leave out" never leave the device.
- **A person says what each column is for.** We guess, they correct. A column can be a tick box only when all its values mean yes or no, so no value is lost.
- **Every page is its own sheet.** Nine rows each, with its own code. Pages can come back in any order, or never, and each merges alone.
- **A page is only read against the list it came from.** Lists name their rows `r1`, `r2` and so on, so a page from another list would write on the wrong people. The team's store looks a page up within the open list. In the browser, a new list discards the pages of the previous one.
- **What comes in can go out.** "Download as CSV" gives the merged records back. Cells that a spreadsheet would run as a formula get a leading `'`.

## Consequences

- Up to 100 rows for each list and 20 lists for each team. Nobody can rename or delete a list yet.
- The browser holds one list. Its panel says so before replacing it.
- Excel workbooks (`.xlsx`) are refused with instructions, not converted.
