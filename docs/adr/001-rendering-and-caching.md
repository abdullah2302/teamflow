# ADR 001: Rendering and caching strategy

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision owners:** TeamFlow maintainers

## Context

TeamFlow combines authenticated workspace dashboards with public project pages. Dashboard
responses depend on Supabase session state and workspace membership, while project lists,
tasks, and activity can be reused between authorized requests. Some aggregate widgets are
intentionally slow to demonstrate streaming. Public project pages are identical for every
visitor and can be generated without a session.

The application also needs a clear persistence boundary: server-rendered pages and Server
Actions should not issue Prisma queries directly or allow a cache hit to skip authorization.

## Decisions

### Rendering

- Use the Next.js App Router. Components remain Server Components unless they need browser
  state, effects, event handlers, or browser APIs; client boundaries stay at the smallest
  interactive leaf.
- Keep authenticated dashboard routes dynamic. They read and verify the session and perform
  a workspace-membership check for every request. Do not cache rendered dashboard HTML.
- Pre-render the public `/p` pages with `generateStaticParams` and hourly ISR (`revalidate =
3600`). The build must have database connectivity to enumerate public project parameters.
- Start independent page reads together with `Promise.all`; do not serialize unrelated
  queries behind request waterfalls.
- Stream the slower workspace/project statistics under `<Suspense>`. Render the page shell
  and primary project content without waiting for those secondary aggregates.

### Data access and authorization

- Keep all request-time Prisma reads and writes in `src/server/data/*`, with `server-only`
  guards, TypeScript result types, and Zod validation at the DAL boundary.
- Keep identity and authorization in the request layer. Protected pages and Server Actions
  call `requireMember` before reading workspace-scoped records; relation scopes on mutations
  prevent IDs from another project or workspace from being used.
- Keep form parsing, user-facing errors, redirects, notifications, and cache invalidation in
  feature/action modules. Keep transaction boundaries for related writes inside DAL
  operations.
- Keep `lib/db.ts` as the singleton Prisma client. The standalone seed script may construct
  its own Prisma client because it is an offline maintenance command, not request-time code.

### Caching

- Use React `cache()` only for request-local deduplication (for example current identity,
  membership checks, and user-specific workspace lists).
- Use Next.js 15 `unstable_cache` through `cachedQuery()` for shared, serializable workspace
  and project data. Cache keys use the workspace/project slug arguments; cache tags are
  scoped by workspace and then by project, member list, or activity as appropriate.
- Never read cookies, headers, or the current user inside a shared cached query. Authorization
  must happen before invoking it.
- Cache ISO timestamps, not relative-time presentation. Compute “minutes ago” per request.
- Use explicit invalidation tags after mutations, with short time-based revalidation as a
  fallback for clock-sensitive counts and invitation claims.
- Leave the client Router Cache at the Next.js 15 default. Server Action revalidation is
  responsible for refreshing affected routes after a mutation.

The query catalog in `lib/query-catalog.ts` is the canonical inventory of query lifetimes,
tags, invalidation triggers, and reasons. `npm run check:caching` checks it against the
query exports and the generated table in `docs/caching.md`.

## Alternatives considered

1. **Cache authenticated route output.** Rejected because route output depends on user session
   and membership; a shared result risks exposing one user's workspace data to another.
2. **Do not cache dashboard data.** Rejected because the dashboard repeats project/task reads
   across pages and would do unnecessary database work on every request.
3. **Put Prisma calls in pages and Server Actions.** Rejected because persistence rules,
   query validation, and transaction logic would be duplicated across the UI boundary.
4. **Use the Next.js 16 `"use cache"` API.** Deferred because the project currently targets
   Next.js 15.5. `cachedQuery()` centralizes the current API so a later migration can preserve
   the established keys and tags.

## Consequences

- A signed-in request still performs its membership check, even when the data query is a cache
  hit. Request-local memoization avoids repeating that check within the same render.
- Tag correctness is part of data consistency. A new query must be added to the catalog, and
  its mutation paths must invalidate the tags that cover changed data.
- Self-hosted multi-instance deployments need a shared Next.js cache handler for cross-instance
  cache consistency. Hosted platforms should use their supported shared cache behavior.
- Builds that pre-render public pages need access to the configured PostgreSQL database.
- Slow statistics do not block the primary project UI, at the cost of those numbers appearing
  after the rest of the page.
