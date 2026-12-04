import "server-only";

import { cache } from "react";

import type { ProjectSummary } from "@/features/projects/types";
import { cacheTags, cachedQuery } from "@/lib/cache";
import { db } from "@/lib/db";
import { isoDate, timeAgo } from "@/lib/format";

import { WORKSPACE_AUDIT_SCOPE } from "@/server/data/audit";
import {
  identifierSchema,
  parseDataInput,
  workspaceSlugSchema,
} from "@/server/data/validation";

export interface Workspace {
  slug: string;
  name: string;
  plan: "Starter" | "Team" | "Business";
}

export interface WorkspaceCard extends Workspace {
  members: number;
  projects: number;
  role: "Owner" | "Admin" | "Member";
}

export interface MemberItem {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Member";
  /** false = invited, has not signed up yet */
  joined: boolean;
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

/** Only the teams this user belongs to. */
export const listWorkspaces = cache(async (userId: string): Promise<Workspace[]> => {
  userId = parseDataInput(identifierSchema, userId);
  const rows = await db.workspace.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "asc" },
    select: { slug: true, name: true, plan: true },
  });
  return rows.map((r) => ({ slug: r.slug, name: r.name, plan: planLabel[r.plan] }));
});

export async function getWorkspaceCards(userId: string): Promise<WorkspaceCard[]> {
  userId = parseDataInput(identifierSchema, userId);
  const rows = await db.workspace.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      name: true,
      plan: true,
      _count: { select: { members: true, projects: true } },
      members: { where: { userId }, select: { role: true } },
    },
  });
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    plan: planLabel[r.plan],
    members: r._count.members,
    projects: r._count.projects,
    role: roleLabel[r.members[0]?.role ?? "MEMBER"],
  }));
}

// Counts (owned projects, open tasks) change with projects and tasks, so this query also carries the
// "projects" tag. Short lifetime because the "Invited -> joined" flip is not invalidated by tag.
export const getMembers = cachedQuery({
  name: "getMembers",
  revalidate: 60,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [
    cacheTags.workspace(workspace),
    cacheTags.members(workspace),
    cacheTags.projects(workspace),
  ],
  run: async (workspace: string): Promise<MemberItem[]> => {
    const rows = await db.member.findMany({
      where: { workspace: { slug: workspace } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        userId: true,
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
      joined: r.userId !== null,
      ownedProjects: r._count.ownedProjects,
      openTasks: r._count.tasks,
    }));
  },
});

interface WorkspaceAuditRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}

const getWorkspaceAuditRows = cachedQuery({
  name: "getWorkspaceAuditRows",
  revalidate: 60,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [
    cacheTags.workspace(workspace),
    cacheTags.activity(workspace),
  ],
  run: async (workspace: string): Promise<WorkspaceAuditRow[]> => {
    const rows = await db.activityLog.findMany({
      where: { workspace, project: WORKSPACE_AUDIT_SCOPE },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, actor: true, action: true, target: true, createdAt: true },
    });
    return rows.map((row) => ({
      id: row.id,
      actor: row.actor,
      action: row.action,
      target: row.target,
      createdAt: row.createdAt.toISOString(),
    }));
  },
});

export async function getWorkspaceAuditLog(workspace: string): Promise<Activity[]> {
  const rows = await getWorkspaceAuditRows(workspace);
  const now = new Date();
  return rows.map((row) => ({
    id: row.id,
    actor: row.actor,
    action: row.action,
    target: row.target,
    time: timeAgo(new Date(row.createdAt), now),
  }));
}

const verbs = {
  TODO: "added",
  IN_PROGRESS: "started",
  REVIEW: "sent for review",
  DONE: "completed",
} as const;

interface ActivityRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  updatedAt: string; // ISO string: JSON-safe, so it can live in the cache
}

// Cache the DATA (timestamps), not the presentation ("12 min ago" would be wrong a minute later).
const getActivityRows = cachedQuery({
  name: "getActivityRows",
  revalidate: 300,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [
    cacheTags.workspace(workspace),
    cacheTags.activity(workspace),
  ],
  run: async (workspace: string): Promise<ActivityRow[]> => {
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
    return rows.map((r) => ({
      id: r.id,
      actor: r.assignee?.name ?? "Someone",
      action: `${verbs[r.status]} “${r.title}” in`,
      target: r.project.name,
      updatedAt: r.updatedAt.toISOString(),
    }));
  },
});

export async function getActivity(workspace: string): Promise<Activity[]> {
  const rows = await getActivityRows(workspace);
  const now = new Date(); // computed per request, outside the cache
  return rows.map((r) => ({
    id: r.id,
    actor: r.actor,
    action: r.action,
    target: r.target,
    time: timeAgo(new Date(r.updatedAt), now),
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
