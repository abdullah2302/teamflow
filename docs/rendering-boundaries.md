# Rendering boundaries

Rule: every component is a Server Component unless it needs state, effects, event handlers
or browser APIs. `"use client"` goes on the smallest leaf possible.

## Server components

| Component / file                                                                          | Why it is a server component                                                          |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `app/layout.tsx`                                                                          | Static shell, fonts and metadata.                                                     |
| `app/(marketing)/layout.tsx`, `Footer`, `Hero`, `Features`, `Faq`, other landing sections | Static markup only.                                                                   |
| `app/(auth)/layout.tsx`, login and signup pages                                           | Markup plus server actions.                                                           |
| `app/(app)/app/[workspace]/layout.tsx`                                                    | Reads params and the `theme` cookie, runs workspace queries.                          |
| `DashboardShell`, `TopBar`                                                                | Composition only. TopBar builds command items on the server.                          |
| Overview, Projects, Project detail, Team, Settings pages                                  | Async data fetching with Prisma.                                                      |
| `StatCard`, `ActivityList`, `ProjectProgress`, `ProjectCard`, `TaskBoard`                 | Presentation of server data. Zero client JS.                                          |
| `WorkspaceStatsStrip`, `ProjectStatsPanel`                                                | Async components that await a promise and stream behind `<Suspense>`.                 |
| `app/(marketing)/p/**` (public project pages)                                             | Pre-rendered with `generateStaticParams`, revalidated hourly.                         |
| `src/server/data/*`, `lib/db.ts`                                                          | Import `server-only`. Prisma access is confined to this DAL. Never reach the browser. |
| `loading.tsx`, `PageSkeleton`, `StatsSkeleton`                                            | Static markup.                                                                        |

## Client components

| Component                         | Why it is a client component                                          |
| --------------------------------- | --------------------------------------------------------------------- |
| `ThemeToggle`                     | `useState`, click handler, writes `document.cookie`.                  |
| `CommandPalette`                  | Global `keydown` listener (Ctrl+K), state, portal, router navigation. |
| `CollapsiblePanel`                | Open/close state. Receives server-rendered `children` (composition).  |
| `Sidebar`, `MobileNav`            | `usePathname` for the active link.                                    |
| `Breadcrumbs`                     | `usePathname` to build the crumbs.                                    |
| `Navbar` (marketing)              | `usePathname` and mobile menu state.                                  |
| `Pricing`                         | Monthly/yearly toggle state.                                          |
| `SegmentError`, every `error.tsx` | Error boundaries must be client components.                           |
| `NotFoundView`                    | `useParams` to build the back link.                                   |

## Rules we follow

1. Client components never import `src/server/data/*`, `features/*/data.ts`, `features/*/queries.ts` or `lib/db.ts`.
   Data flows down as props.
2. Client components may use `import type` from server modules, and plain files such as
   `features/projects/types.ts` (no `server-only`).
3. Secrets stay in server-only variables. Only `NEXT_PUBLIC_*` values reach the browser.
4. Server components are passed into client components as `children`
   (`CollapsiblePanel` wraps `ActivityList`).

## Proving the server-only guard

A client component that imports a data-access module:

```tsx
"use client";
import { getProjects } from "@/server/data/project-queries";
export function Bad() {
  return <p>{String(getProjects)}</p>;
}
```

was imported from a page and `next build` failed:

```
Failed to compile.

./src/server/data/project-queries.ts
Error: You're importing a component that needs "server-only". That only works in a
Server Component which is not supported in the pages/ directory.
```

The test file was removed afterwards.

## First-load JavaScript (`next build`)

Next.js 15.5.29, measured in a build with Google Fonts stubbed out (fonts do not change JS size).

| Route              | Size  | First Load JS |
| ------------------ | ----- | ------------- |
| `/app/[workspace]` | 517 B | 107 kB        |

Shared by all routes: 103 kB. Re-measure with `npm run build` on your machine and update this table.
