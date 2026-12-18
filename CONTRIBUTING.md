# Contributing to SyncUpGrid

Thanks for your interest in contributing! Bug reports, feature requests,
and pull requests are all welcome.

## Development setup

Everything runs in Docker — no local Node.js install required:

```sh
git clone https://github.com/ssadras/SyncUpGrid.git
cd SyncUpGrid
cp .env.example .env
docker compose up
```

Then open **http://localhost:3000**. Source files are bind-mounted, so
edits hot-reload without a rebuild. See the [README](README.md) for the
default bootstrap admin credentials and full project structure.

To stop: `docker compose down` (data persists in `prisma/dev.db` on disk).

## Common tasks

Run these inside the running container:

```sh
docker compose exec app npx eslint .          # lint
docker compose exec app npx next build        # typecheck + production build check
docker compose exec app npx prisma studio     # browse the SQLite data
```

(`next build` runs the project's full typecheck as part of the build —
including Next.js's route-generated types, which don't exist yet on a
fresh clone, so a standalone `tsc --noEmit` isn't reliable on its own.)

If you change `prisma/schema.prisma`, generate a migration:

```sh
docker compose exec app npx prisma migrate dev --name <short_description>
```

The Prisma CLI reads `DATABASE_URL` from the environment (it no longer loads
`.env` itself), which `docker compose` already provides. A relative
`file:` URL such as `file:./dev.db` resolves against `prisma/`, as it did
before Prisma 7.

Migrations under `prisma/migrations/` are committed — don't edit an
already-committed migration; add a new one instead.

If you change the CSV column-naming rules, regenerate the reference
template so it doesn't drift from actual app behavior:

```sh
docker run --rm -v "${PWD}:/app" -w /app node:26-slim node scripts/generate-template.mjs
```

## Making a change

1. Fork the repo and create a branch off `main` (`git checkout -b my-change`).
2. Make your change, keeping it focused — smaller PRs are easier to review.
3. Run lint, typecheck, and build locally (see above) before opening a PR.
4. Open a pull request describing what changed and why. Link any related
   issue.
5. CI (lint + build) runs automatically on the PR; please make sure it's
   green.

## Reporting bugs / requesting features

Open a [GitHub issue](https://github.com/ssadras/SyncUpGrid/issues) with:

- What you expected to happen vs. what actually happened.
- Steps to reproduce (for bugs).
- Relevant environment details (browser, Docker version, etc.) if it seems
  environment-specific.

## Security issues

Please **do not** open a public issue for security vulnerabilities — see
[SECURITY.md](SECURITY.md) instead.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md). By
participating, you're expected to uphold it.
