// Single source of truth for "which query is cached, for how long, under which tag, and why".
// docs/caching.md and the /app/debug/cache page both show this list.
// `npm run check:caching` fails if an exported query is missing from here.

export type CacheLayer =
  "Data Cache" | "Request memoization" | "Route Cache (ISR)" | "None";

export interface QueryCatalogEntry {
  name: string;
  source: string;
  layer: CacheLayer;
  lifetime: string;
  tags: string;
  invalidatedBy: string;
  reason: string;
}

const P = "src/server/data/project-queries.ts";
const W = "src/server/data/workspace-queries.ts";
const A = "lib/auth.ts";

export const queryCatalog: QueryCatalogEntry[] = [
  // ---- project and task data: cached ----
  {
    name: "getProjects",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, projects:<ws>",
    invalidatedBy: "any task change, project created or deleted",
    reason: "Read on every dashboard page. Progress changes only when a task changes.",
  },
  {
    name: "getProject",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, project:<ws>:<p>",
    invalidatedBy: "that project is edited or deleted",
    reason: "Per-project tag: editing project A never refreshes project B.",
  },
  {
    name: "getProjectDecisions",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, project-decisions:<ws>:<p>",
    invalidatedBy: "a decision is created, edited or deleted in that project",
    reason: "Project decision history is shared by workspace members, not user-specific.",
  },
  {
    name: "getProjectPulseUpdates",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, project-pulses:<ws>:<p>",
    invalidatedBy: "a weekly pulse is created or edited in that project",
    reason: "Recent weekly updates are shared by project members and cached per project.",
  },
  {
    name: "getProjectTasks",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, project:<ws>:<p>",
    invalidatedBy: "task created, edited, moved or deleted in that project",
    reason:
      "Largest read on the project page; includes dependency links and versions cached data when its shape changes.",
  },
  {
    name: "getWorkspaceLabels",
    source: P,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>",
    invalidatedBy: "workspace task label created or deleted",
    reason: "Reusable colored labels are shared across project task boards.",
  },
  {
    name: "getWorkspaceStats",
    source: P,
    layer: "Data Cache",
    lifetime: "60 s",
    tags: "ws:<ws>, projects:<ws>",
    invalidatedBy: "any task change, project created or deleted",
    reason:
      "Slow aggregate (5 counts). Short lifetime because 'overdue' depends on the clock.",
  },
  {
    name: "getProjectStats",
    source: P,
    layer: "Data Cache",
    lifetime: "60 s",
    tags: "ws:<ws>, project:<ws>:<p>",
    invalidatedBy: "task change in that project",
    reason:
      "Slow aggregate streamed behind <Suspense>. Short lifetime because 'overdue' depends on the clock.",
  },
  {
    name: "getProjectActivityLog",
    source: P,
    layer: "Data Cache",
    lifetime: "60 s",
    tags: "ws:<ws>, project:<ws>:<p>, activity:<ws>",
    invalidatedBy: "task changes in that project",
    reason:
      "Shows only this project's audit trail on its own route; relative timestamps are computed per request.",
  },
  // ---- public pages: route cache ----
  {
    name: "listPublicProjectParams",
    source: P,
    layer: "None",
    lifetime: "build time",
    tags: "-",
    invalidatedBy: "-",
    reason:
      "Only runs inside generateStaticParams at build time, so nothing to cache at request time.",
  },
  {
    name: "listPublicProjects",
    source: P,
    layer: "Route Cache (ISR)",
    lifetime: "3600 s",
    tags: "path: /p",
    invalidatedBy: "revalidatePath('/p') when a project is created or deleted",
    reason: "Public page, same for everyone, so the whole HTML is cached.",
  },
  {
    name: "getPublicProject",
    source: P,
    layer: "Route Cache (ISR)",
    lifetime: "3600 s",
    tags: "path: /p/<ws>/<p>",
    invalidatedBy: "revalidatePath('/p/<ws>/<p>') on any task or project change",
    reason: "Public page, same for everyone. Pre-rendered with generateStaticParams.",
  },
  // ---- workspace data ----
  {
    name: "getMembers",
    source: W,
    layer: "Data Cache",
    lifetime: "60 s",
    tags: "ws:<ws>, members:<ws>, projects:<ws>",
    invalidatedBy:
      "member invited, invitation claimed, any project or task change (counts)",
    reason:
      "Includes per-member counts. Short lifetime because 'invited -> joined' can happen during a render.",
  },
  {
    name: "getWorkspaceAuditLog",
    source: W,
    layer: "Data Cache",
    lifetime: "60 s",
    tags: "ws:<ws>, activity:<ws>",
    invalidatedBy: "member or workspace changes and invitation claims",
    reason: "Shows a recent, timestamped audit trail to workspace managers.",
  },
  {
    name: "getActivity",
    source: W,
    layer: "Data Cache",
    lifetime: "300 s",
    tags: "ws:<ws>, activity:<ws>",
    invalidatedBy: "any task change",
    reason:
      "Cached rows hold ISO timestamps. '12 min ago' is computed per request so it is never stale.",
  },
  {
    name: "summarizeProjects",
    source: W,
    layer: "None",
    lifetime: "-",
    tags: "-",
    invalidatedBy: "-",
    reason:
      "Pure function over data we already fetched. No database access, nothing to cache.",
  },
  // ---- user-specific: never cached ----
  {
    name: "listWorkspaces",
    source: W,
    layer: "Request memoization",
    lifetime: "one request",
    tags: "-",
    invalidatedBy: "-",
    reason:
      "Depends on WHO is asking. A shared cache could show one person's teams to another.",
  },
  {
    name: "getWorkspaceCards",
    source: W,
    layer: "None",
    lifetime: "-",
    tags: "-",
    invalidatedBy: "-",
    reason: "User-specific list that must show a new team or invitation immediately.",
  },
  // ---- authentication and authorization: never cached across requests ----
  {
    name: "getCurrentUser",
    source: A,
    layer: "Request memoization",
    lifetime: "one request",
    tags: "-",
    invalidatedBy: "-",
    reason: "Reads the session cookie. Must be re-verified on every request.",
  },
  {
    name: "requireUser",
    source: A,
    layer: "None",
    lifetime: "-",
    tags: "-",
    invalidatedBy: "-",
    reason: "Thin wrapper over getCurrentUser that redirects when signed out.",
  },
  {
    name: "requireMember",
    source: A,
    layer: "Request memoization",
    lifetime: "one request",
    tags: "-",
    invalidatedBy: "-",
    reason:
      "Permission check. A cache hit must never skip it, so it is only de-duplicated within one request.",
  },
  // ---- debug experiment ----
  {
    name: "getCachedClock",
    source: "features/debug/cached-clock.ts",
    layer: "Data Cache",
    lifetime: "10 s",
    tags: "debug-clock",
    invalidatedBy: "the 'Invalidate' button on /app/debug/cache",
    reason:
      "Teaching experiment: shows time-based revalidation and manual tag invalidation.",
  },
];
