# Paper evaluation

`pnpm eval:paper` photographs a page with a simulator ([report](REPORT.md)). Real paper needs hands:

1. Print `pages.pdf` at 100% or "fit to page". Its first page shows what to write; `pnpm eval:paper-pages` makes it again.
2. Write it on the next three pages with an ordinary pen. The last one stays blank: it catches invented marks.
3. Photograph each page with a phone, with its four corner codes in view. Change one thing at a time: daylight, a lamp, your own shadow, an angle, a page that was folded in a pocket.
4. Put the photos in `photos/`, which git ignores. Name them after what changed, such as `iphone-lamp-folded.jpg`: the names go into the report. JPEG, PNG and HEIC (on a Mac) all work.
5. Run `pnpm eval:photos`. It writes `REAL.md`, and calls nothing outside this computer.
