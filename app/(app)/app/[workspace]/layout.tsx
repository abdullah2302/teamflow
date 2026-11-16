import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { DashboardShell } from "@/features/dashboard/components/DashboardShell";
import { getWorkspace, listWorkspaces } from "@/features/workspaces/data";

interface WorkspaceLayoutProps {
  children: ReactNode;
  params: Promise<{ workspace: string }>;
}

export default async function WorkspaceLayout({
  children,
  params,
}: WorkspaceLayoutProps) {
  const { workspace: slug } = await params;

  // Independent work starts together: no waterfall inside the layout.
  const [workspace, workspaces, cookieStore] = await Promise.all([
    getWorkspace(slug),
    listWorkspaces(),
    cookies(),
  ]);

  // Invalid slug: handled by app/(app)/app/not-found.tsx (branded 404, no shell).
  if (!workspace) notFound();

  const theme = cookieStore.get("theme")?.value === "dark" ? "dark" : "light";

  return (
    <DashboardShell workspace={workspace} workspaces={workspaces} theme={theme}>
      {children}
    </DashboardShell>
  );
}
