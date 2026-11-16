# TeamFlow

Project and task management app built with Next.js 15 (App Router), TypeScript, Tailwind CSS v4,
PostgreSQL and Prisma 7. No `src/` folder: `app/`, `features/`, `lib/` and `config/` live in the project root.

## Quick start

```bash
npm install                 # also runs prisma generate
cp .env.example .env
npm run db:up               # PostgreSQL in Docker (skip if you have your own)
npm run db:migrate          # create tables
npm run db:seed             # 75 demo rows
npm run dev                 # http://localhost:3000
```

Rebuild the database from scratch in one command: `npm run db:reset`

Demo pages: `/app/acme/projects`, `/app/acme/projects/website-relaunch`, `/p` (public showcase).

## Scripts

| Command              | What it does                          |
| -------------------- | ------------------------------------- |
| `npm run dev`        | Dev server                            |
| `npm run build`      | Production build                      |
| `npm run lint`       | ESLint                                |
| `npm run typecheck`  | TypeScript check                      |
| `npm run format`     | Prettier                              |
| `npm run db:up`      | Start PostgreSQL with Docker          |
| `npm run db:migrate` | `prisma migrate dev`                  |
| `npm run db:seed`    | Seed the database                     |
| `npm run db:reset`   | Drop, migrate and seed in one command |
| `npm run db:studio`  | Prisma Studio                         |

## Structure

```
app/
  layout.tsx                 html + fonts
  (marketing)/               landing, about, blog, contact, /p public projects
  (auth)/                    /login, /signup
  (app)/app/[workspace]/     dashboard shell, overview, projects, team, settings
features/                    dashboard, landing, layout, overview, projects, workspaces, blog
lib/                         db.ts (Prisma singleton), timing.ts, cn.ts, ui.ts, format.ts
config/site.ts               site name, nav, default workspace
prisma/                      schema.prisma, migrations/, seed.ts
docs/                        rendering-boundaries.md, data-layer.md
```

Imports use the `@/` alias, which points at the project root (for example `@/features/layout/components/Navbar`).

## Commit rules

Commits follow Conventional Commits. A pre-commit hook runs lint-staged and typecheck.

```bash
git commit -m "feat: add pricing section"   # allowed
git commit -m "added stuff"                 # blocked
```

## Notes

- Sign up and log in are demos: they redirect and store nothing.
- Team names, testimonials and emails are sample content.
- Read `docs/data-layer.md` for the schema, indexes, timing log and streaming notes.
