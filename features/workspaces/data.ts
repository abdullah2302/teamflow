import "server-only";

import { cache } from "react";

import type { ProjectSummary } from "@/features/projects/types";
import { db } from "@/lib/db";
import { isoDate, timeAgo } from "@/lib/format";

export interface Workspace {
  slug: string;
  name: string;
  plan: "Starter" | "Team" | "Business";
}

export interface MemberItem {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Member";
  ownedProjects: number;
  openTasks: number;
}

export interface Activity {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
}

export interface OverviewStats {
  projects: number;
  active: number;
  avgProgress: number;
  dueSoon: number;
}

const planLabel = { STARTER: "Starter", TEAM: "Team", BUSINESS: "Business" } as const;
const roleLabel = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member" } as const;

// React cache() = request memoization: the layout and the page can both call this
// and only one query runs per request.
export const getWorkspace = cache(
  async (slug: string): Promise<Workspace | undefined> => {
    const row = await db.workspace.findUnique({
      where: { slug },
      select: { slug: true, name: true, plan: true },
    });
    return row
      ? { slug: row.slug, name: row.name, plan: planLabel[row.plan] }
      : undefined;
  },
);

export const listWorkspaces = cache(async (): Promise<Workspace[]> => {
  const rows = await db.workspace.findMany({
    orderBy: { createdAt: "asc" },
    select: { slug: true, name: true, plan: true },
  });
  return rows.map((r) => ({ slug: r.slug, name: r.name, plan: planLabel[r.plan] }));
});

export async function getMembers(workspace: string): Promise<MemberItem[]> {
  const rows = await db.member.findMany({
    where: { workspace: { slug: workspace } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      _count: {
        select: { ownedProjects: true, tasks: { where: { status: { not: "DONE" } } } },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: roleLabel[r.role],
    ownedProjects: r._count.ownedProjects,
    openTasks: r._count.tasks,
  }));
}

const verbs = {
  TODO: "added",
  IN_PROGRESS: "started",
  REVIEW: "sent for review",
  DONE: "completed",
} as const;

export async function getActivity(workspace: string): Promise<Activity[]> {
  const rows = await db.task.findMany({
    where: { project: { workspace: { slug: workspace } } },
    orderBy: { updatedAt: "desc" },
    take: 6,
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
      assignee: { select: { name: true } },
      project: { select: { name: true } },
    },
  });
  const now = new Date();
  return rows.map((r) => ({
    id: r.id,
    actor: r.assignee?.name ?? "Someone",
    action: `${verbs[r.status]} “${r.title}” in`,
    target: r.project.name,
    time: timeAgo(r.updatedAt, now),
  }));
}

/** Pure helper: derive overview numbers from the project list we already fetched. */
export function summarizeProjects(projects: ProjectSummary[]): OverviewStats {
  const in30Days = isoDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) ?? "";
  return {
    projects: projects.length,
    active: projects.filter((p) => p.status === "ACTIVE").length,
    avgProgress: projects.length
      ? Math.round(projects.reduce((sum, p) => sum + p.progress, 0) / projects.length)
      : 0,
    dueSoon: projects.filter(
      (p) => p.status !== "DONE" && p.due !== null && p.due <= in30Days,
    ).length,
  };
}
