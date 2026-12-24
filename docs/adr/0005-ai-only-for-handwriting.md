# 5. Use a model only to read handwriting

Status: proposed, for iteration 3

## Context

Ticks are arithmetic. Handwriting is not. Amplify connects to Amazon Bedrock with the app's own role, so there is no key to store, but Bedrock is billed apart from the free plan.

## Decision

Send only the crop of a handwritten cell, never the page. The model proposes text; a person confirms it beside the picture. The merge never depends on the model: when it is off, slow or over its daily limit, the reviewer types the note, as today.

## Consequences

- Needs a server-side daily limit, since the demo is public.
- Needs an evaluation set of real handwriting before we claim any accuracy.
