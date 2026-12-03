import Link from "next/link";

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { getNavItems } from "@/features/dashboard/nav";
import type { Workspace } from "@/features/workspaces/data";

import { Breadcrumbs } from "./Breadcrumbs";
import { CommandPalette, type CommandItem } from "./CommandPalette";
import type { Theme } from "./DashboardShell";
import { ThemeToggle } from "./ThemeToggle";

interface TopBarProps {
  workspace: Workspace;
  workspaces: Workspace[];
  theme: Theme;
  user: { name: string; email: string };
  notificationCount: number;
}

export function TopBar({
  workspace,
  workspaces,
  theme,
  user,
  notificationCount,
}: TopBarProps) {
  const commands: CommandItem[] = [
    ...getNavItems(workspace.slug).map((item) => ({
      id: item.href,
      label: `Go to ${item.label}`,
      href: item.href,
      group: "Navigate",
    })),
    {
      id: "new-project",
      label: "Create a project",
      href: `/app/${workspace.slug}/projects/new`,
      group: "Create",
    },
    { id: "new-team", label: "Create a team", href: "/app/new", group: "Create" },
    { id: "all-teams", label: "All teams", href: "/app", group: "Workspace" },
    ...workspaces.map((w) => ({
      id: `workspace-${w.slug}`,
      label: `Switch to ${w.name}`,
      href: `/app/${w.slug}`,
      group: "Workspace",
    })),
  ];

  return (
    <header className="border-edge bg-paper/90 sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b-2 px-5 backdrop-blur lg:px-8">
      <Breadcrumbs />

      <div className="flex items-center gap-2 sm:gap-3">
        <CommandPalette items={commands} />
        <Link
          href={`/app/${workspace.slug}/notifications`}
          aria-label={`Notifications${notificationCount > 0 ? `, ${notificationCount} unread` : ""}`}
          className="border-edge bg-surface hover:bg-lime relative grid size-10 place-items-center rounded-full border-2"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          {notificationCount > 0 && (
            <span className="bg-brand absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold text-white">
              {notificationCount > 99 ? "99+" : notificationCount}
            </span>
          )}
        </Link>
        <ThemeToggle initialTheme={theme} />
        <details className="relative">
          <summary className="border-edge bg-surface flex cursor-pointer list-none items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold">
            <span className="bg-signal size-2.5 rounded-full" />
            <span className="max-w-28 truncate">{workspace.name}</span>
          </summary>
          <ul className="sticker absolute right-0 mt-3 w-60 p-2 shadow-[3px_3px_0_0_var(--color-edge)]">
            {workspaces.map((w) => (
              <li key={w.slug}>
                <Link
                  href={`/app/${w.slug}`}
                  className="hover:bg-lime hover:text-ink block rounded-lg px-3 py-2 text-sm font-medium"
                  aria-current={w.slug === workspace.slug ? "true" : undefined}
                >
                  {w.name}
                  {w.slug === workspace.slug && (
                    <span className="float-right text-xs">●</span>
                  )}
                </Link>
              </li>
            ))}
            <li className="border-line mt-1 border-t-2 pt-1">
              <Link
                href="/app/new"
                className="hover:bg-lime hover:text-ink block rounded-lg px-3 py-2 text-sm font-bold"
              >
                + Create a team
              </Link>
              <Link
                href="/app"
                className="hover:bg-lime hover:text-ink block rounded-lg px-3 py-2 text-sm font-medium"
              >
                All teams
              </Link>
            </li>
          </ul>
        </details>
        <details className="relative">
          <summary
            aria-label="Account menu"
            className="border-edge bg-lime font-display text-ink grid size-10 cursor-pointer list-none place-items-center rounded-full border-2 text-sm font-extrabold"
          >
            {user.name.charAt(0).toUpperCase()}
          </summary>
          <div className="sticker absolute right-0 mt-3 w-64 p-2 shadow-[3px_3px_0_0_var(--color-edge)]">
            <p className="truncate px-3 pt-2 text-sm font-bold">{user.name}</p>
            <p className="text-ink-soft truncate px-3 pb-2 text-xs">{user.email}</p>
            <div className="border-line border-t-2 pt-1">
              <LogoutButton className="hover:bg-lime hover:text-ink w-full rounded-lg px-3 py-2 text-left text-sm font-bold" />
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}
