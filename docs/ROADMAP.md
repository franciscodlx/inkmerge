# Roadmap

Submissions close January 15, 2027, 11:59 p.m. PT. Each iteration ends with `pnpm check` and `pnpm e2e` passing.

| #   | Iteration                                                                               | Status                                                                                                                   |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | Print, read a photo, three-way merge, review. Works in one browser                      | Done                                                                                                                     |
| 2   | Amplify backend: tables, row-level security, sign-in, teams. The demo needs no account  | Done                                                                                                                     |
| 3   | Bedrock reads handwritten notes, with a daily limit and an evaluation set               | Built. Waits for Bedrock access on the account and for real handwriting                                                  |
| 4   | Preview and production deploys, CI with the real backend, uptime checks                 | Done                                                                                                                     |
| 5   | Real paper: several printers, phones, pens and lights. Tune thresholds on that evidence | Simulated photos done ([report](../evals/paper/REPORT.md)). [Kit](../evals/paper/README.md) ready, waits for real photos |
| 6   | Your own tables: import a CSV, choose which columns the pen can fill, several pages     | Done                                                                                                                     |
| 7   | History with the ink behind each change, undo, English and Spanish                      | Done                                                                                                                     |
| 8   | Submission: article, video under 3 minutes, measured costs, final accessibility pass    | [Drafts](submission) ready. Waits for real paper, the recording and publishing                                           |

## Submission checklist

- [x] Amplify skill installed from the AWS Agent Toolkit ([evidence](agent-toolkit/README.md))
- [x] App live on Amplify at a public URL: https://inkmerge.amplify.app (must stay up through judging)
- [x] Public repository with an OSI license (Apache-2.0)
- [ ] Video under 3 minutes that names the competition aloud; description starts with #AWSAmplifyCompetition
- [ ] Article of 500+ words on Builder Center, with running cost and category tag
