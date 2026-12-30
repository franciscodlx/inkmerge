# 11. History keeps the ink, and undoing is a merge

Status: accepted, 2026-12-29

## Context

After a merge nobody could tell who had changed a value, or check it against the paper. A wrong merge had to be repaired by hand.

## Decision

- **The ink of each change is kept with it.** Only the area where the pen writes: never the page, and nothing of what was printed. Half size, four greys, on plain white: about 2 KB. The app says so before a team merges. In the demo it stays in the browser.
- **History and records are written together.** `merge_page` does both or neither. Nobody can edit history through the Data API, not even a member.
- **Undoing follows the rule of every other write.** A value goes back only if it is still what the pen wrote. What somebody changed later stays, and the app names it.
- **Names, not addresses.** History shows the name on the account. Without one, sign-up uses the start of the email address, so we show "someone in the team" instead.
- **A picture is only a picture.** History accepts PNG data written in the text itself. An address would tell its owner who is looking.

## Consequences

- The last 50 merges of each list are kept, 20 in the demo. Older ones are deleted with their ink.
- Edits made in the table are not in history, only pages.
- An undo cannot be undone. The page can be read and merged again.

## Languages

English and Spanish live in `src/ui/words`. TypeScript refuses a language with a missing sentence. Messages on screen are kept as functions, so they change language too. A printed page keeps the language it was printed in. People's records, and the example round, are never translated.
