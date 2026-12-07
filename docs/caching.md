# Caching and revalidation (Day 5)

Next.js 15.5 (App Router). The `src/server/data/*` layer owns database reads; cacheable reads use the
**Data Cache** through `unstable_cache`, wrapped by `cachedQuery()` in `lib/cache.ts`. Every cached query carries tags, and every mutation invalidates only the tags it
really changed.

## The four caches

| Layer               | What it stores                          | Where it lives         | Default in Next.js 15                                 | How we use it                                                                |
| ------------------- | --------------------------------------- | ---------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| Request memoization | Result of a function, for ONE request   | Server memory          | On for `fetch`; `cache()` for the rest                | `getCurrentUser`, `requireMember`, `listWorkspaces` use React `cache()`      |
| Data Cache          | Result of a data fetch, across requests | Server disk / platform | `fetch` is **not** cached; `unstable_cache` is opt-in | Project, task, member and activity queries (`cachedQuery`)                   |
| Full Route Cache    | Rendered HTML + RSC payload of a route  | Server                 | Static routes only; dynamic routes are skipped        | Marketing pages, `/p` public project pages (ISR, 1 h)                        |
| Client Router Cache | RSC payloads of visited routes          | Browser memory         | `staleTime: 0` for pages in 15                        | Left at the default. Server Actions that call `revalidateTag` also clear it. |

The dashboard routes read the session cookie, so they are always **dynamic** and never enter the Full Route Cache.
That is why the Data Cache matters for them: it removes database work, not rendering.

## How the defaults differ by Next.js version

| Version               | `fetch`                                                                | GET route handlers | Client router cache (pages) | Caching API for non-`fetch` data                                                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------- | ------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14                    | cached by default (`force-cache`)                                      | cached by default  | 30 s even for dynamic pages | `unstable_cache`                                                                                                                                                                                              |
| **15 (this project)** | **not cached** (`no-store`)                                            | **not cached**     | **0 s**                     | **`unstable_cache`** (`"use cache"` only behind `experimental` flags)                                                                                                                                         |
| 16                    | not cached; everything is dynamic unless you opt in with `"use cache"` | not cached         | 0 s                         | `"use cache"` + `cacheLife` + `cacheTag` (`cacheComponents: true`). `updateTag` for read-your-writes in Server Actions, `revalidateTag(tag, "max")` for stale-while-revalidate. `unstable_cache` still works. |

Upgrading later: `cachedQuery` is the only place that calls `unstable_cache`. Moving to Next 16 means changing that one
function to a `"use cache"` helper that calls `cacheLife(...)` and `cacheTag(...)`. The tags and lifetimes below stay the same.

## Design rules

1. **Cache data, not people.** A cached function never reads `cookies()`, `headers()` or the user. Its arguments
   (workspace slug, project slug) are the cache key.
2. **Authorize before reading the cache.** Every page, layout and Server Action calls `requireMember(slug)` first. That
   check is per request and is never cached, so a cache hit cannot skip a permission check.
3. **User-specific lists are not cached** (`listWorkspaces`, `getWorkspaceCards`). A shared cache could show one person's teams to another.
4. **Cache timestamps, compute the presentation.** `getActivityRows` stores ISO times; "12 min ago" is computed per request.
5. **One tag per workspace on everything** (`ws:<slug>`), plus finer tags so a change refreshes only its own data.
6. **Time-based lifetimes are a safety net**, not the main mechanism. Short ones (60 s) are used where the value depends on
   the clock (overdue counts).

## Tags and who invalidates them

| Tag                | Attached to                                                       | Invalidated when                                               |
| ------------------ | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| `ws:<ws>`          | every cached query of that workspace                              | a member or workspace setting changes                          |
| `projects:<ws>`    | `getProjects`, `getWorkspaceStats`, `getMembers`                  | a task changes in any project, or a project is created/deleted |
| `project:<ws>:<p>` | `getProject`, `getProjectTasks`, `getProjectStats` of ONE project | a task changes in that project, or that project is deleted     |
| `activity:<ws>`    | `getActivityRows`, `getWorkspaceAuditRows`                        | task changes and workspace audit events                        |
| `members:<ws>`     | `getMembers`                                                      | a member or invitation is added, edited, removed, or claimed   |
| `debug-clock`      | `getCachedClock` (experiment)                                     | the button on `/app/debug/cache`                               |

| Mutation (Server Action)                    | Tags invalidated                                     | Also                                       |
| ------------------------------------------- | ---------------------------------------------------- | ------------------------------------------ |
| `createTask`, `setTaskStatus`, `deleteTask` | `project:<ws>:<p>`, `projects:<ws>`, `activity:<ws>` | `revalidatePath('/p/<ws>/<p>')`            |
| `createProject`                             | `projects:<ws>`                                      | `revalidatePath('/p')`                     |
| `deleteProject`                             | `project:<ws>:<p>`, `projects:<ws>`, `activity:<ws>` | `revalidatePath('/p')` and the public page |
| member and invitation actions               | `ws:<ws>`, `members:<ws>`, `projects:<ws>`           | revalidate the team page                   |
| workspace rename                            | `ws:<ws>`                                            | revalidate workspace and public pages      |
| `createWorkspace`                           | none (user-specific lists are not cached)            |                                            |

Helpers: `features/projects/invalidate.ts` (`invalidateProjectData`, `invalidateProjectList`, `invalidateMembers`).

## Every query

Generated from `lib/query-catalog.ts`. `npm run check:caching` fails if an exported query is missing, or if this table is out of date
(`npm run check:caching -- --write` regenerates it).

<!-- QUERY-TABLE:START -->

| Query                     | Source                                 | Cached?             | Lifetime    | Tags                                     | Invalidated by                                                          | Why                                                                                                          |
| ------------------------- | -------------------------------------- | ------------------- | ----------- | ---------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `getProjects`             | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>, projects:<ws>                   | any task change, project created or deleted                             | Read on every dashboard page. Progress changes only when a task changes.                                     |
| `getProject`              | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>, project:<ws>:<p>                | that project is edited or deleted                                       | Per-project tag: editing project A never refreshes project B.                                                |
| `getProjectDecisions`     | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>, project-decisions:<ws>:<p>      | a decision is created, edited or deleted in that project                | Project decision history is shared by workspace members, not user-specific.                                  |
| `getProjectPulseUpdates`  | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>, project-pulses:<ws>:<p>         | a weekly pulse is created or edited in that project                     | Recent weekly updates are shared by project members and cached per project.                                  |
| `getProjectTasks`         | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>, project:<ws>:<p>                | task created, edited, moved or deleted in that project                  | Largest read on the project page; includes dependency links and versions cached data when its shape changes. |
| `getWorkspaceLabels`      | `src/server/data/project-queries.ts`   | Data Cache          | 300 s       | ws:<ws>                                  | workspace task label created or deleted                                 | Reusable colored labels are shared across project task boards.                                               |
| `getWorkspaceStats`       | `src/server/data/project-queries.ts`   | Data Cache          | 60 s        | ws:<ws>, projects:<ws>                   | any task change, project created or deleted                             | Slow aggregate (5 counts). Short lifetime because 'overdue' depends on the clock.                            |
| `getProjectStats`         | `src/server/data/project-queries.ts`   | Data Cache          | 60 s        | ws:<ws>, project:<ws>:<p>                | task change in that project                                             | Slow aggregate streamed behind <Suspense>. Short lifetime because 'overdue' depends on the clock.            |
| `getProjectActivityLog`   | `src/server/data/project-queries.ts`   | Data Cache          | 60 s        | ws:<ws>, project:<ws>:<p>, activity:<ws> | task changes in that project                                            | Shows only this project's audit trail on its own route; relative timestamps are computed per request.        |
| `listPublicProjectParams` | `src/server/data/project-queries.ts`   | None                | build time  | -                                        | -                                                                       | Only runs inside generateStaticParams at build time, so nothing to cache at request time.                    |
| `listPublicProjects`      | `src/server/data/project-queries.ts`   | Route Cache (ISR)   | 3600 s      | path: /p                                 | revalidatePath('/p') when a project is created or deleted               | Public page, same for everyone, so the whole HTML is cached.                                                 |
| `getPublicProject`        | `src/server/data/project-queries.ts`   | Route Cache (ISR)   | 3600 s      | path: /p/<ws>/<p>                        | revalidatePath('/p/<ws>/<p>') on any task or project change             | Public page, same for everyone. Pre-rendered with generateStaticParams.                                      |
| `getMembers`              | `src/server/data/workspace-queries.ts` | Data Cache          | 60 s        | ws:<ws>, members:<ws>, projects:<ws>     | member invited, invitation claimed, any project or task change (counts) | Includes per-member counts. Short lifetime because 'invited -> joined' can happen during a render.           |
| `getWorkspaceAuditLog`    | `src/server/data/workspace-queries.ts` | Data Cache          | 60 s        | ws:<ws>, activity:<ws>                   | member or workspace changes and invitation claims                       | Shows a recent, timestamped audit trail to workspace managers.                                               |
| `getActivity`             | `src/server/data/workspace-queries.ts` | Data Cache          | 300 s       | ws:<ws>, activity:<ws>                   | any task change                                                         | Cached rows hold ISO timestamps. '12 min ago' is computed per request so it is never stale.                  |
| `summarizeProjects`       | `src/server/data/workspace-queries.ts` | None                | -           | -                                        | -                                                                       | Pure function over data we already fetched. No database access, nothing to cache.                            |
| `listWorkspaces`          | `src/server/data/workspace-queries.ts` | Request memoization | one request | -                                        | -                                                                       | Depends on WHO is asking. A shared cache could show one person's teams to another.                           |
| `getWorkspaceCards`       | `src/server/data/workspace-queries.ts` | None                | -           | -                                        | -                                                                       | User-specific list that must show a new team or invitation immediately.                                      |
| `getCurrentUser`          | `lib/auth.ts`                          | Request memoization | one request | -                                        | -                                                                       | Reads the session cookie. Must be re-verified on every request.                                              |
| `requireUser`             | `lib/auth.ts`                          | None                | -           | -                                        | -                                                                       | Thin wrapper over getCurrentUser that redirects when signed out.                                             |
| `requireMember`           | `lib/auth.ts`                          | Request memoization | one request | -                                        | -                                                                       | Permission check. A cache hit must never skip it, so it is only de-duplicated within one request.            |
| `getCachedClock`          | `features/debug/cached-clock.ts`       | Data Cache          | 10 s        | debug-clock                              | the 'Invalidate' button on /app/debug/cache                             | Teaching experiment: shows time-based revalidation and manual tag invalidation.                              |

<!-- QUERY-TABLE:END -->

## Measured results

Production build (`npm run build && npm start`), seeded database, signed in as a team owner.

**Cache hit vs miss, project page** (it includes a stats query that takes 1.5 s on purpose):

| Request                 | Time   |
| ----------------------- | ------ |
| first load (cache miss) | 1.53 s |
| second load (cache hit) | 0.05 s |

**Editing one project.** A task was added to `website-relaunch`, then every page was opened again.

| Regenerated                                                                           | Still served from cache (untouched)      |
| ------------------------------------------------------------------------------------- | ---------------------------------------- |
| `getProject`, `getProjectTasks`, `getProjectStats` of `website-relaunch`              | `getProject` of `mobile-onboarding`      |
| `getProjects`, `getWorkspaceStats`, `getMembers`, `getActivityRows` (list-level data) | `getProjectTasks` of `mobile-onboarding` |
|                                                                                       | `getProjectStats` of `mobile-onboarding` |

Invalidated tags: `project:acme:website-relaunch`, `projects:acme`, `activity:acme`. No tag of the other project was touched.

**Time-based revalidation** (`getCachedClock`, 10 s): the value stays the same inside the window. After it expires, the first
read still returns the **old** value and starts a refresh in the background (stale-while-revalidate); the next read returns the new value.
**Manual invalidation** (`revalidateTag`) is different: the next read is already new.

**Authorization**: a signed-in person who is not in the team gets a 404 for every page and every Server Action
(a task could not be created by replaying the real form). A plain member can create and move tasks but cannot delete a project.

## Experiments (Day 5 practice)

Open `/app/debug/cache` (always on in development; in production set `ENABLE_CACHE_DEBUG=true`). It shows this page's render
time next to the cached clock, every cached entry with its tags, lifetime, generation time, state and hit/miss counts,
the recent invalidations, and the table above.

1. **Dev vs production.** Reload the page several times in `npm run dev`, then run `npm run build && npm start` and repeat.
   The render time always changes (the page is dynamic). The cached clock changes only every 10 s.
2. **10-second revalidate.** Watch the cached clock: stable for 10 s, then one reload shows the old value and the next shows a new one.
3. **Tag by hand.** Pick `debug-clock` in "Invalidate a tag by hand" and press the button: the next render has a new value.
4. **A real mutation.** Press "Run queries", add a task on a project page, press "Run queries" again, and compare the
   "Generated at" column: only that project's entries and the list-level entries moved.

## Limits to know about

- The entries table is bookkeeping kept in **one server process** and is empty after a restart. The cache itself is separate.
- `unstable_cache` stores entries on the server's disk when self-hosting. Several server instances need a shared cache handler
  to see each other's invalidations. Hosting platforms usually provide one.
- Cached values must be JSON-safe: that is why dates are ISO strings.
- `revalidateTag` cannot run while a page renders. The teams page claims invitations during render, so it does not invalidate;
  `getMembers` has a 60 s lifetime to cover that.
