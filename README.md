# Inkmerge

**Your clipboard is a branch.** Print live records, write on them with a pen, photograph the page, and merge the ink back without losing what changed meanwhile.

Built for the AWS _Amplify your Ideas_ competition. Status: iteration 1 of 8, running locally. See the [roadmap](docs/ROADMAP.md).

## The problem

Home-delivered meal programs run on paper route sheets. One [volunteer handbook](https://www.beloitmealsonwheels.org/wp-content/uploads/2022/04/Volunteer-Handbook-rev32022.pdf) calls the clipboard its primary means of communicating with volunteers, and another program warns that [missing or late route sheets affect its funding](https://www.mowmcvolunteers.org/checklist). Paper works for the volunteer. It fails in the office: while the page is out, someone calls to change a door code or a diet, and by the time the page returns both copies are partly wrong. Somebody retypes one over the other.

That is a merge conflict, and software has known how to handle those for decades. Inkmerge treats a printed page as a branch that has been offline for a few hours.

## How it works

1. **Print.** The page is a frozen copy of the records with a code in each corner and a dot beside every row.
2. **Write.** Tick boxes and leave notes with any pen. No phone, account or training.
3. **Photograph.** The browser finds the page, straightens it, and picks out only the cells with ink. The photo stays on the device.
4. **Merge.** Each cell is compared three ways: what was printed, what the pen wrote, what the record says now. Changes on one side go through. Real conflicts wait for a person, next to a picture of the ink.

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

No printer? Press **Fill in an example and read it**, or draw on the page on screen.

## Code map

| Folder               | Holds                                                                 |
| -------------------- | --------------------------------------------------------------------- |
| `src/domain`         | Merge rules, page layout, geometry and ink detection. No dependencies |
| `src/application`    | Reading a photographed page, written against ports                    |
| `src/infrastructure` | QR reading (ZXing), page rendering, browser storage and canvas        |
| `src/ui`, `src/app`  | React components and the Next.js shell                                |
| `test`, `e2e`        | Property tests, simulated photographs, browser tests                  |

ESLint enforces the direction of these layers. Decisions are in [`docs/adr`](docs/adr).

## Limits today

- Handwritten notes are typed by the reviewer from their picture. Reading them with Amazon Bedrock is iteration 3.
- Records and printed copies live in one browser. The shared database is iteration 2.
- One page holds 8 rows. A pen can add a tick but not remove one that was printed.
- Photographs are simulated in tests (angle, shade, noise, blur, curl). Trials with real paper and phones are pending.

## Prior art

[Obsidian reMarkable ink round trip](https://github.com/weissi1994/obsidian-remarkable-ink-round-trip) merges tablet ink three ways with a note. Form scanners turn paper into new records. We found no tool that merges ordinary paper back into records that kept changing.

## License

[Apache-2.0](LICENSE). All people in the demo are invented.
