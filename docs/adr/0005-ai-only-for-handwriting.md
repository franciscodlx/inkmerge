# 5. Use a model only to read handwriting

Status: accepted. The model itself is still to be chosen, by the evaluation below.

## Context

Ticks are arithmetic. Handwriting is not. Amplify connects to Amazon Bedrock with the app's own role, so there is no key to store, but Bedrock is billed apart from the free plan. Notes can hold personal details.

## Decision

- **Send only the writing line.** Not the page, not the name beside it, not even what was printed in the same cell. The server refuses any picture larger than one line.
- **Only when somebody asks, and only with an account.** The demo sends nothing.
- **The model suggests; a person confirms.** An unchecked suggestion takes no part in the merge and blocks it. When the model is off, slow, unsure or over the limit, the person types the note, as before.
- **Count before calling.** `take_reading` counts each reading in Postgres as the person who asks: 40 a day each, 300 a day for everybody. A call that fails stays counted, because it can still be billed.
- **Choose by evidence.** `evals/handwriting` runs Nova Lite, Claude Haiku 5.5 and Muse Ember 1.1 over the same real notes with the app's own crop and prompt. Wrong answers weigh more than declined ones. On a tie, the cheapest on Bedrock wins. Muse is measured there and is not part of the app.

## Consequences

- The most a day can cost is 300 short requests, whatever happens in the browser.
- Eight accounts can use up everybody's day. Then people type, and nothing else stops working.
- No accuracy is claimed until real handwriting has been measured.
- The button appears only in builds with `BEDROCK_MODEL_ID`, so connecting a model needs a new deployment.
