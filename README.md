# Inkmerge

**Your clipboard is a branch.** Print live records, write on them with a pen, photograph the page, and merge the ink back without losing what changed meanwhile.

**Try it: [inkmerge.amplify.app](https://inkmerge.amplify.app).** The demo needs no account.

Built for the AWS _Amplify your Ideas_ competition. Status: iteration 8 of 8, the submission. See the [roadmap](docs/ROADMAP.md).

## The problem

Home-delivered meal programs run on paper route sheets. One [volunteer handbook](https://www.beloitmealsonwheels.org/wp-content/uploads/2022/04/Volunteer-Handbook-rev32022.pdf) calls the clipboard its primary means of communicating with volunteers, and another program warns that [missing or late route sheets affect its funding](https://www.mowmcvolunteers.org/checklist). Paper works for the volunteer. It fails in the office: while the page is out, someone calls to change a door code or a diet, and by the time the page returns both copies are partly wrong. Somebody retypes one over the other.

That is a merge conflict, and software has known how to handle those for decades. Inkmerge treats a printed page as a branch that has been offline for a few hours.

## How it works

1. **Print.** The page is a frozen copy of the records with a code in each corner and a dot beside every row.
2. **Write.** Tick boxes and leave notes with any pen. No phone, account or training.
3. **Photograph.** The browser finds the page, straightens it, and picks out only the cells with ink. The photo stays on the device; a team keeps only a small picture of each mark.
4. **Merge.** Each cell is compared three ways: what was printed, what the pen wrote, what the record says now. Changes on one side go through. Real conflicts wait for a person, next to a picture of the ink.

| What comes back                                                                                                                                          | What Inkmerge asks                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Example page: delivery ticks in blue ink, and the note “Knock on the window” written under the printed “Key under the blue pot”](docs/images/page.png) | ![Conflict for Ines Carvalho: the page said “Key under the blue pot”, the pen wrote “Knock on the window”, the record says now “Key is with the neighbour”. A person chooses](docs/images/conflict.png) |

Both pictures are from the demo, with its example ink.

If a teammate changes a record while you are checking the ink, nothing is overwritten: the new value comes back as a conflict to settle.

**Continue on your phone** shows a code that carries the printed page to a phone, so the demo can be printed from a computer and photographed with a phone. The page is inside the code; no server receives it ([ADR 12](docs/adr/0012-carry-a-page-to-a-phone.md)).

**What was merged** lists every page that came back, who merged it and the ink behind each change. Undoing one puts back only what nobody has changed since ([ADR 11](docs/adr/0011-history-with-ink.md)).

The app and the printed page speak English and Spanish.

If the page is bent enough for a mark to land on the wrong person, Inkmerge asks for another photo.

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:7310
pnpm check      # types, lint, format, unit and integration tests
pnpm exec playwright install chromium
pnpm e2e        # browser tests with accessibility audits, desktop and phone
```

That runs the demo, which stays in your browser. For teams, start the backend as well. It needs Docker and AWS CLI 2.44 or later, runs on your machine, and creates nothing in AWS:

```bash
aws amplifygen3 local run   # Postgres, sign-in and the app, all local
pnpm test:backend           # who can see and change what, against that Postgres
pnpm e2e                    # now also covers two people sharing a team
```

The last two create test accounts and teams in the local database, and remove them.

**Your own records:** open _Use your own list_, choose a CSV file and say which columns the pen can fill. _Download as CSV_ gives the merged records back.

No printer? Press **Fill in an example and read it**, or draw on the page on screen.

## Code map

| Folder               | Holds                                                                 |
| -------------------- | --------------------------------------------------------------------- |
| `src/domain`         | Merge rules, page layout, geometry and ink detection. No dependencies |
| `src/application`    | Reading a photographed page, written against ports                    |
| `src/infrastructure` | QR reading (ZXing), page rendering, browser storage, Amplify backend  |
| `migrations`         | Tables, row-level security and the functions that write               |
| `src/ui`, `src/app`  | React components and the Next.js shell                                |
| `test`, `e2e`        | Property tests, simulated photographs, browser tests                  |

ESLint enforces the direction of these layers. Decisions are in [`docs/adr`](docs/adr).

`ops` holds the uptime check that runs from a homelab and from GitHub Actions ([ADR 8](docs/adr/0008-watch-with-a-real-query.md)), and the script that starts the Amplify backend in CI.

## Limits today

- Handwritten notes are typed by the reviewer from their picture. With `BEDROCK_REGION` and `BEDROCK_MODEL_ID` set at build time, signed-in teams can ask Amazon Bedrock for a suggestion, which a person still confirms ([ADR 5](docs/adr/0005-ai-only-for-handwriting.md)). Its accuracy on real handwriting is [not measured yet](evals/handwriting/README.md).
- A list comes from a CSV file and holds up to 100 rows. It cannot be renamed or deleted yet ([ADR 10](docs/adr/0010-own-lists.md)).
- Anyone with a team’s link can join. Replacing the link and removing people are pending.
- Teammates’ changes appear when the window comes back into focus, not live.
- One page holds 9 rows; longer lists print on several pages. A pen can add a tick but not remove one that was printed.
- Photographs are simulated in tests (angle, shade, noise, blur, curl). Trials with real paper and phones are pending.

## Prior art

[Obsidian reMarkable ink round trip](https://github.com/weissi1994/obsidian-remarkable-ink-round-trip) merges tablet ink three ways with a note. Form scanners turn paper into new records. We found no tool that merges ordinary paper back into records that kept changing.

## License

[Apache-2.0](LICENSE). All people in the demo are invented.
