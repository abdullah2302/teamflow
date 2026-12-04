# Data layer

Runtime Prisma access lives in `src/server/data/*`. These server-only modules expose typed,
Zod-validated operations for project, task, workspace, notification, audit, and query data.
Feature actions retain request parsing, authorization, user-facing errors, cache invalidation, and
redirects; they call the DAL for database work. `lib/db.ts` is the only application module that
constructs Prisma Client. `prisma/seed.ts` uses a standalone client because it is an offline
maintenance script, not request-time application code.

The DAL validates identifiers and write payloads before issuing queries. Authorization stays at
the application boundary: every protected page and action calls `requireMember` before fetching
team-scoped data, and the DAL scopes mutations by workspace/project relations where applicable.
Database transactions keep related task/dependency and workspace/member writes atomic.

PostgreSQL + Prisma 7 (`@prisma/adapter-pg`). Models: `Workspace`, `Member`, `Project`, `Task`.

## Relations

```
Workspace 1 ─── * Member
Workspace 1 ─── * Project
Member    1 ─── * Project   (owner, ON DELETE NO ACTION)
Project   1 ─── * Task      (ON DELETE CASCADE)
Member    1 ─── * Task      (assignee, optional, ON DELETE SET NULL)
```

## Indexes and why

| Index                               | Used by                                               |
| ----------------------------------- | ----------------------------------------------------- |
| `Workspace(slug)` unique            | Every dashboard route looks the workspace up by slug. |
| `Member(workspaceId, email)` unique | One person per email inside a workspace.              |
| `Member(workspaceId)`               | Team page.                                            |
| `Project(workspaceId, slug)` unique | Project URLs: `/app/<workspace>/projects/<slug>`.     |
| `Project(workspaceId, status)`      | Filtering the projects list by status.                |
| `Project(ownerId)`                  | Foreign key lookups, owner counts.                    |
| `Project(isPublic)`                 | `generateStaticParams` and the showcase page.         |
| `Task(projectId, status)`           | Task board and per-status counts.                     |
| `Task(assigneeId)`                  | Workload per member.                                  |
| `Task(dueDate)`                     | Overdue and due-soon counts.                          |
| `Task(updatedAt)`                   | Recent-activity feed.                                 |

Project progress is not stored. It is computed from done tasks / total tasks.

## Commands

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `npm run db:up`      | Start PostgreSQL in Docker (`docker-compose.yml`).                   |
| `npm run db:migrate` | `prisma migrate dev`: create and apply migrations in development.    |
| `npm run db:seed`    | Seed 75 rows (3 workspaces, 12 members, 10 projects, 50 tasks).      |
| `npm run db:reset`   | Drop the database, re-apply every migration, then seed. One command. |
| `npm run db:studio`  | Browse the data.                                                     |

In Prisma 7, `migrate reset` does not run the seed by itself, which is why `db:reset` chains
`prisma db seed`. The seed clears the tables first, so running it twice is safe.

## No request waterfalls: the timing log

Every page wraps its queries with `createQueryLog` (`lib/timing.ts`). Each line shows when a query
started relative to the request and how long it took. Parallel queries all start at about `+0ms`.

Captured from `npm run dev` against the seeded database:

```
[db] overview acme | workspace (cached)         start +   0ms  took   95ms
[db] overview acme | projects + task counts     start +   0ms  took  103ms
[db] overview acme | recent activity            start +   1ms  took  103ms
[db] overview acme | blocking queries: wall 104ms vs 301ms if run one after another

[db] project acme/missing | project             start +   1ms  took  225ms
[db] project acme/missing | tasks + assignees   start +   2ms  took  238ms
[db] project acme/missing | blocking queries: wall 240ms vs 463ms if run one after another

[db] project acme/website-relaunch | stats widget (streamed)  start +   0ms  took 1500ms
[db] project acme/website-relaunch | project                  start +   3ms  took  671ms
[db] project acme/website-relaunch | tasks + assignees        start +   3ms  took  673ms
```

(The first request after a restart is slower because of compilation and the first database connection.)

## Streaming

`ProjectStatsPanel` and `WorkspaceStatsStrip` wait `SLOW_STATS_MS` (default 1500 ms) to imitate a slow
aggregation. The page starts that promise first, does not await it, and passes it to the widget inside
`<Suspense>`. Measured on the project detail page: first byte after about 0.5 s, full page after about 1.6 s.
The shell, tasks and skeleton are visible first and the stats fill in afterwards.

## Pre-rendering public projects

Dashboard routes read cookies (theme), so they are dynamic. Public pages live outside the dashboard at
`/p/[workspace]/[project]` and use `generateStaticParams` + `revalidate = 3600`.
`next build` output:

```
├ ○ /p                                  1h
├ ● /p/[workspace]/[project]            1h
├   ├ /p/acme/website-relaunch
├   ├ /p/acme/brand-refresh
├   ├ /p/globex/customer-portal
├   └ [+2 more paths]
```

The database must be reachable (and `DATABASE_URL` set) when `next build` runs. If it is not, the build
still succeeds but pre-renders nothing and logs a warning.
