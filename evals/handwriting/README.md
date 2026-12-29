# Handwriting evaluation

Compares models on real handwriting, through the same page reader, crop and prompt as the app.

1. Print `pages.pdf` at 100% or "fit to page". `pnpm eval:pages` makes it again.
2. Copy each printed line by hand on the space beside it, as you normally write. Two or three people is better than one.
3. Photograph each page with all four corner codes in view. Save the photos as JPEG or PNG in `photos/`, which git ignores.
4. Run `AWS_PROFILE=<profile> pnpm eval:handwriting`. It calls paid models: about 24 short requests each.

`REPORT.md` separates wrong answers from declined ones. Declining only costs some typing; a wrong answer can slip past the reviewer, so between two models with similar results prefer the one with fewer wrong answers.

Muse Ember is included only if `.env.local` has `MUSE_API_KEY`. It is here for comparison: the app itself uses Amazon Bedrock.
