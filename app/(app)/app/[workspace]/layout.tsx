import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { DashboardShell } from "@/features/dashboard/components/DashboardShell";
import { getUnreadNotificationCount } from "@/features/notifications/data";
import { listWorkspaces } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";

interface WorkspaceLayoutProps {
  children: ReactNode;
  params: Promise<{ workspace: string }>;
}

export default async function WorkspaceLayout({
  children,
  params,
}: WorkspaceLayoutProps) {
  const { workspace: slug } = await params;

  // Signed out -> /login. Not a member of this team -> branded 404.
  const access = await requireMember(slug);

  const [workspaces, cookieStore, notificationCount] = await Promise.all([
    listWorkspaces(access.user.id),
    cookies(),
    getUnreadNotificationCount(access.workspace.id, access.member.id),
  ]);
  const theme = cookieStore.get("theme")?.value === "dark" ? "dark" : "light";

  return (
    <DashboardShell
      workspace={access.workspace}
      workspaces={workspaces}
      theme={theme}
      user={{ name: access.user.name, email: access.user.email }}
      notificationCount={notificationCount}
    >
      {children}
    </DashboardShell>
  );
}
