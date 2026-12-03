import type { ReactNode } from "react";

import { Toaster } from "@/features/projects/components/toast";
import type { Workspace } from "@/features/workspaces/data";

import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export type Theme = "light" | "dark";

interface DashboardShellProps {
  workspace: Workspace;
  workspaces: Workspace[];
  theme: Theme;
  user: { name: string; email: string };
  notificationCount: number;
  children: ReactNode;
}

export function DashboardShell({
  workspace,
  workspaces,
  theme,
  user,
  notificationCount,
  children,
}: DashboardShellProps) {
  return (
    <div
      id="app-shell"
      data-theme={theme}
      className="bg-paper text-ink min-h-screen lg:pl-64"
    >
      <Sidebar workspace={workspace.slug} workspaceName={workspace.name} />
      <div className="flex min-h-screen flex-col">
        <TopBar
          workspace={workspace}
          workspaces={workspaces}
          theme={theme}
          user={user}
          notificationCount={notificationCount}
        />
        <main className="bg-grid flex-1 px-5 pt-8 pb-28 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>
      <MobileNav workspace={workspace.slug} />
      {/* One toast outlet for the whole app shell (optimistic-action failures, etc.). */}
      <Toaster />
    </div>
  );
}
