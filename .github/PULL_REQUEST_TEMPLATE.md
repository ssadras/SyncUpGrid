## What does this PR do?

<!-- A clear, concise description of the change. -->

## Why?

<!-- What problem does this solve? Link any related issue, e.g. "Fixes #123". -->

## How was this tested?

<!-- e.g. `docker compose exec app npx eslint .`, `docker compose exec app npx next build`,
manual testing steps, etc. -->

## Checklist

- [ ] Lint passes (`npx eslint .`)
- [ ] Build passes (`npx next build`)
- [ ] If the Prisma schema changed, a migration was added (`npx prisma migrate dev`)
- [ ] If the CSV export/column-naming logic changed, `weekly_availability_template.csv`
      was regenerated (`node scripts/generate-template.mjs`)
- [ ] Docs (README, CONTRIBUTING, etc.) updated if behavior changed
