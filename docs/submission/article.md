<!--
Draft for AWS Builder Center. Before publishing:
  1. Fill in every [BRACKET]. Do not publish with one left.
  2. Tag: #social-good
  3. Upload the two pictures from docs/images; Builder Center cannot read them from the repository.
     Swap page.png for a photo of a real page as soon as there is one.
-->

# Your clipboard is a branch: merging pen and paper back into live records

Every weekday, volunteers for home-delivered meal programs leave a kitchen with hot food and a printed list. One [volunteer handbook](https://www.beloitmealsonwheels.org/wp-content/uploads/2022/04/Volunteer-Handbook-rev32022.pdf) calls the clipboard its primary means of communicating with them. Another program warns that [missing or late route sheets affect its funding](https://www.mowmcvolunteers.org/checklist).

Paper is a good tool for that job. It needs no battery, no account and no training. The trouble starts in the office. While the page is out, someone calls: the door code changed, there is a new allergy. The office updates the record. Two hours later the page comes back with ticks and a note about the same person. Now both copies are partly right, and somebody retypes one over the other.

Developers know this problem. It is a merge conflict.

**Inkmerge treats a printed page as a branch that was offline for a few hours.** You print live records, write on them with any pen, and photograph the page. Each cell is then compared three ways: what was printed, what the pen wrote, and what the record says now. If only one side changed, that change goes through. If both did, a person decides, next to a picture of the ink.

![Conflict for Ines Carvalho: the page said “Key under the blue pot”, the pen wrote “Knock on the window”, the record says now “Key is with the neighbour”. A person chooses](../images/conflict.png)

- **Try it:** https://inkmerge.amplify.app (the demo needs no account or printer)
- **Code:** https://github.com/franciscodlx/inkmerge
- **Video:** [VIDEO LINK]
- **Category:** #social-good

![Example page: delivery ticks in blue ink, and the note “Knock on the window” written under the printed “Key under the blue pot”](../images/page.png)

## Who it is for

The coordinator of a small meal program, who has a spreadsheet, a printer, and volunteers who should not have to install anything. The volunteer changes nothing about their day. The coordinator stops retyping, and stops losing the phone call that came in at 11:40.

It is not only for meals. Any CSV file works: tool loans, shelter beds, medicine rounds. You say which columns are only printed, which are tick boxes and which are for notes.

## How it is built

- **AWS Amplify Gen 3** hosts the Next.js app and its backend: Postgres, sign-in and a data API, deployed with one command. Row-level security keeps each team's records to itself.
- **The photo is read in the browser.** Codes in the corners say which page it is and straighten it, and a dot beside every row shows whether the paper was bent. The photo never leaves the device. A team keeps only a picture of each mark, about 2 KB.
- **Every write names the value it replaces.** If a teammate changed that value a second earlier, nothing is written and the cell comes back as a conflict. Postgres checks this, not the browser.
- **Undoing is a merge too.** It puts back only what nobody has changed since, and says what it left alone.

I built it with Claude Code and the `aws-amplify` skill from the AWS Agent Toolkit. The skill set up the local backend, shaped the security policies, and warned me early that free backends pause when nobody uses them.

## The "aha" moment

I expected handwriting to be the hard part. It was shadows.

Early on, the reader looked for anything darker than the paper around the page. It passed every test I had. Then I built a simulator that photographs pages badly: shadows, pale pens, blur, curled paper, chat compression. In 60 random photos, the first reader invented 91 marks. A shadow across a tick box became "Delivered", with no warning.

For a meal program, that is the worst possible error: the record says someone was fed.

The fix was to stop asking "is this dark?" and ask "is this darker than the paper right next to it?". On the same 60 photos, invented marks went from 91 to 0, and none of the real ones were lost. When the reader cannot be sure, it asks for another photo or for a person. **A tool that touches other people's records should prefer a question to a guess.**

Those photos were simulated. [REAL PAPER: how many pages, printers, phones and pens; what was read, missed or asked about. If this was not done, say so here in one sentence and delete these brackets.]

## A tip for other builders

On the free plan, Amplify pauses a backend after 7 days without use, and a paused backend does not wake up when somebody visits. The backend's `/health` address did not count as use when I measured it. A real query did.

So I set up an hourly query from a small server at home. Then I did the arithmetic. An idle database goes to sleep after 5 minutes, and the free plan gives 100 BCU-hours a month. My checks could have spent up to 80 of them, and running out pauses the backend too. My monitoring could have caused the outage it was watching for. It now checks the page every hour and the database only every 6. **Before you schedule anything, multiply it by a month.**

The resource that helped me most was [the Amplify page on backend capacity](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.html). Read it before you deploy.

## What it costs to run

**$0 a month.** Inkmerge runs on Amplify's Basic plan, which has no overage: past a limit it stops, and it does not bill.

| What             | Used by Inkmerge                                                                   | Free each month                      |
| ---------------- | ---------------------------------------------------------------------------------- | ------------------------------------ |
| Data transfer    | 1.2 MB for a first visit that prints and reads a page                              | 100 GB, about 85,000 of those visits |
| Database storage | 9 MB                                                                               | 1 GB for each branch                 |
| Backend compute  | 0 for the demo, which never calls the backend; 17 BCU-hours at most for monitoring | 100 BCU-hours                        |

If a program outgrew that, the next plan is $20 a month.

I also built an optional step where Amazon Bedrock suggests what a handwritten note says and a person confirms it. It is not switched on in the live app, so it adds nothing to the cost. [BEDROCK: update if AWS enables it before the deadline.]

## What I learned, and what I would do differently

- **Test on ugly input first.** The simulator found what my tidy tests had hidden. I would build it before the reader, not after.
- **Defaults can leak.** If you sign up without a name, the start of your email address becomes your name. My history page would have shown it to the whole team. A failing test led me to it.
- **Start with real paper.** I would put a printed page and a phone in front of a volunteer in the first week. [REAL PAPER: adjust once done.]

The limits are in the README, because the people who might use this deserve to know them: a pen can add a tick but not remove a printed one, and handwritten notes are typed by whoever reviews the page.

Paper is not a legacy system to replace. For many people it is the interface that works. It only needed a way to merge.
