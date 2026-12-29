# Inkmerge

Entry for the AWS "Amplify your Ideas" competition (closes 2027-01-15 23:59 PT). Read `README.md`, `docs/ROADMAP.md` and `docs/adr/` first.

- Use the `aws-amplify` skill for anything about Amplify. This app targets Gen 3 (`aws amplifygen3`), never Gen 2.
- Node 24 (`.nvmrc`) and pnpm. Ports: 7310 dev, 7319 E2E.
- Before closing an iteration run `pnpm check`, `pnpm test:backend` and `pnpm e2e`, with the local backend up (`aws amplifygen3 local run`).
- Every change to a record goes through `write_cells` or `applyWrites`, naming the value it replaces: see ADR 6. After a migration, regenerate `src/infrastructure/database.types.ts` with `aws amplifygen3 local gen-types --output-file`.
- Whatever comes from the database passes through `sheet-json.ts` before it is used: teammates can write it, and it ends up in the page's SVG.
- Layers point inwards: app, ui, infrastructure, application, domain. The domain imports nothing.
- `layoutSheet` is shared by printer and reader. Changing it breaks printed pages: see ADR 2.
- Never guess where ink belongs. When unsure, ask for another photo or for a person.
- Repo, UI and commits in English; chat in Spanish. The owner makes the commits.
- Production deploys, deletions and anything billable need the owner's explicit yes.
