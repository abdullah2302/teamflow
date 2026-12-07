import "server-only";

import { cachedQuery, cacheTags } from "@/lib/cache";
import { db } from "@/lib/db";
import { isoDate } from "@/lib/format";
import { simulateLatency } from "@/lib/timing";

import { timeAgo } from "@/lib/format";

import { WORKSPACE_AUDIT_SCOPE } from "@/server/data/audit";
import {
  parseDataInput,
  projectSlugSchema,
  workspaceSlugSchema,
} from "@/server/data/validation";
import {
  progressOf,
  type ProjectDetail,
  type ProjectDecision,
  type ProjectPulse,
  type ProjectStatsData,
  type ProjectSummary,
  type PublicProject,
  type LogEntry,
  type TaskLabel,
  type TaskItem,
  type WorkspaceStats,
} from "@/features/projects/types";

export const getProjects = cachedQuery({
  name: "getProjects",
  revalidate: 300,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [
    cacheTags.workspace(workspace),
    cacheTags.projects(workspace),
  ],
  run: async (workspace: string): Promise<ProjectSummary[]> => {
    // Two independent queries, started together.
    const [projects, taskCounts] = await Promise.all([
      db.project.findMany({
        where: { workspace: { slug: workspace } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          slug: true,
          name: true,
          status: true,
          dueDate: true,
          isPublic: true,
          owner: { select: { name: true } },
        },
      }),
      db.task.groupBy({
        by: ["projectId", "status"],
        where: { project: { workspace: { slug: workspace } } },
        _count: { _all: true },
      }),
    ]);

    return projects.map((p) => {
      const mine = taskCounts.filter((c) => c.projectId === p.id);
      const total = mine.reduce((sum, c) => sum + c._count._all, 0);
      const done = mine.find((c) => c.status === "DONE")?._count._all ?? 0;
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        status: p.status,
        progress: progressOf(done, total),
        owner: p.owner.name,
        due: isoDate(p.dueDate),
        isPublic: p.isPublic,
        taskCount: total,
      };
    });
  },
});

export const getProject = cachedQuery({
  name: "getProject",
  revalidate: 300,
  validate: (workspace: string, slug: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, slug),
  ],
  tags: (workspace: string, slug: string) => [
    cacheTags.workspace(workspace),
    cacheTags.project(workspace, slug),
  ],
  run: async (workspace: string, slug: string): Promise<ProjectDetail | null> => {
    const p = await db.project.findFirst({
      where: { slug, workspace: { slug: workspace } },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        status: true,
        isPublic: true,
        dueDate: true,
        owner: { select: { name: true } },
      },
    });
    if (!p) return null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      status: p.status,
      isPublic: p.isPublic,
      owner: p.owner.name,
      due: isoDate(p.dueDate),
    };
  },
});

// Filters through the relation (project.slug + workspace.slug), so this query does not
// need the project id from getProject() and both can run at the same time.
export const getProjectTasks = cachedQuery({
  name: "getProjectTasks",
  version: 4,
  revalidate: 300,
  validate: (workspace: string, slug: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, slug),
  ],
  tags: (workspace: string, slug: string) => [
    cacheTags.workspace(workspace),
    cacheTags.project(workspace, slug),
  ],
  run: async (workspace: string, slug: string): Promise<TaskItem[]> => {
    const rows = await db.task.findMany({
      where: { project: { slug, workspace: { slug: workspace } } },
      // Drag and drop saves the order, so position inside the column is the source of truth.
      orderBy: [{ status: "asc" }, { position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        position: true,
        assignee: { select: { name: true } },
        labelAssignments: {
          select: {
            label: { select: { id: true, name: true, color: true } },
          },
        },
        dependencies: {
          select: {
            dependsOn: { select: { id: true, title: true, status: true } },
          },
        },
      },
    });
    return rows.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      assignee: t.assignee?.name ?? null,
      due: isoDate(t.dueDate),
      labels: t.labelAssignments.map(({ label }) => label),
      dependencies: t.dependencies.map(({ dependsOn }) => dependsOn),
      position: t.position,
    }));
  },
});

export const getProjectDecisions = cachedQuery({
  name: "getProjectDecisions",
  revalidate: 300,
  validate: (workspace: string, slug: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, slug),
  ],
  tags: (workspace: string, slug: string) => [
    cacheTags.workspace(workspace),
    cacheTags.projectDecisions(workspace, slug),
  ],
  run: async (workspace: string, slug: string): Promise<ProjectDecision[]> => {
    const rows = await db.projectDecision.findMany({
      where: { project: { slug, workspace: { slug: workspace } } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        rationale: true,
        authorUserId: true,
        authorName: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  },
});

export const getProjectPulseUpdates = cachedQuery({
  name: "getProjectPulseUpdates",
  revalidate: 300,
  validate: (workspace: string, slug: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, slug),
  ],
  tags: (workspace: string, slug: string) => [
    cacheTags.workspace(workspace),
    cacheTags.projectPulses(workspace, slug),
  ],
  run: async (workspace: string, slug: string): Promise<ProjectPulse[]> => {
    const rows = await db.projectPulse.findMany({
      where: { project: { slug, workspace: { slug: workspace } } },
      orderBy: [{ weekStart: "desc" }, { updatedAt: "desc" }],
      take: 12,
      select: {
        id: true,
        weekStart: true,
        wins: true,
        risks: true,
        focus: true,
        authorUserId: true,
        authorName: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      weekStart: row.weekStart.toISOString().slice(0, 10),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  },
});

export const getWorkspaceLabels = cachedQuery({
  name: "getWorkspaceLabels",
  revalidate: 300,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [cacheTags.workspace(workspace)],
  run: async (workspace: string): Promise<TaskLabel[]> =>
    db.workspaceLabel.findMany({
      where: { workspace: { slug: workspace } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
});

// ---- "slow" widgets (streamed behind <Suspense>) ----

export const getWorkspaceStats = cachedQuery({
  name: "getWorkspaceStats",
  revalidate: 60,
  validate: (workspace: string): [string] => [
    parseDataInput(workspaceSlugSchema, workspace),
  ],
  tags: (workspace: string) => [
    cacheTags.workspace(workspace),
    cacheTags.projects(workspace),
  ],
  run: async (workspace: string): Promise<WorkspaceStats> => {
    const scope = { project: { workspace: { slug: workspace } } };
    const [[projects, activeProjects, openTasks, overdueTasks, doneTasks, allTasks]] =
      await Promise.all([
        Promise.all([
          db.project.count({ where: { workspace: { slug: workspace } } }),
          db.project.count({
            where: { workspace: { slug: workspace }, status: "ACTIVE" },
          }),
          db.task.count({ where: { ...scope, status: { not: "DONE" } } }),
          db.task.count({
            where: { ...scope, status: { not: "DONE" }, dueDate: { lt: new Date() } },
          }),
          db.task.count({ where: { ...scope, status: "DONE" } }),
          db.task.count({ where: scope }),
        ]),
        simulateLatency(),
      ]);

    return {
      projects,
      activeProjects,
      openTasks,
      overdueTasks,
      completionRate: progressOf(doneTasks, allTasks),
    };
  },
});

export const getProjectStats = cachedQuery({
  name: "getProjectStats",
  revalidate: 60,
  validate: (workspace: string, slug: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, slug),
  ],
  tags: (workspace: string, slug: string) => [
    cacheTags.workspace(workspace),
    cacheTags.project(workspace, slug),
  ],
  run: async (workspace: string, slug: string): Promise<ProjectStatsData> => {
    const scope = { project: { slug, workspace: { slug: workspace } } };
    const [byStatus, overdue, members] = await Promise.all([
      db.task.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
      db.task.count({
        where: { ...scope, status: { not: "DONE" }, dueDate: { lt: new Date() } },
      }),
      db.member.findMany({
        where: { workspace: { slug: workspace } },
        select: {
          name: true,
          _count: { select: { tasks: { where: { project: { slug } } } } },
        },
      }),
      simulateLatency(),
    ]);

    const count = (status: string) =>
      byStatus.find((s) => s.status === status)?._count._all ?? 0;
    return {
      total: byStatus.reduce((sum, s) => sum + s._count._all, 0),
      done: count("DONE"),
      inProgress: count("IN_PROGRESS"),
      overdue,
      workload: members
        .map((m) => ({ name: m.name, tasks: m._count.tasks }))
        .filter((m) => m.tasks > 0)
        .sort((a, b) => b.tasks - a.tasks),
    };
  },
});

// ---- public (pre-rendered) projects ----

export async function listPublicProjectParams(): Promise<
  { workspace: string; project: string }[]
> {
  const rows = await db.project.findMany({
    where: { isPublic: true },
    select: { slug: true, workspace: { select: { slug: true } } },
  });
  return rows.map((r) => ({ workspace: r.workspace.slug, project: r.slug }));
}

export async function listPublicProjects() {
  return db.project.findMany({
    where: { isPublic: true },
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      name: true,
      description: true,
      status: true,
      workspace: { select: { slug: true, name: true } },
    },
  });
}

export async function getPublicProject(
  workspace: string,
  slug: string,
): Promise<PublicProject | null> {
  workspace = parseDataInput(workspaceSlugSchema, workspace);
  slug = parseDataInput(projectSlugSchema, slug);
  const p = await db.project.findFirst({
    where: { slug, isPublic: true, workspace: { slug: workspace } },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      status: true,
      isPublic: true,
      dueDate: true,
      owner: { select: { name: true } },
      workspace: { select: { name: true, slug: true } },
      tasks: {
        orderBy: { createdAt: "asc" },
        select: { id: true, title: true, status: true },
      },
    },
  });
  if (!p) return null;
  const done = p.tasks.filter((t) => t.status === "DONE").length;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    status: p.status,
    isPublic: p.isPublic,
    owner: p.owner.name,
    due: isoDate(p.dueDate),
    workspaceName: p.workspace.name,
    workspaceSlug: p.workspace.slug,
    progress: progressOf(done, p.tasks.length),
    tasks: p.tasks,
  };
}

// ---- audit trail (who, what, when) ----

interface LogRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string; // ISO string: JSON-safe, so it can live in the cache
}

const getProjectActivityRows = cachedQuery({
  name: "getProjectActivityRows",
  revalidate: 60,
  validate: (workspace: string, project: string): [string, string] => [
    parseDataInput(workspaceSlugSchema, workspace),
    parseDataInput(projectSlugSchema, project),
  ],
  tags: (workspace: string, project: string) => [
    cacheTags.workspace(workspace),
    cacheTags.project(workspace, project),
    cacheTags.activity(workspace),
  ],
  run: async (workspace: string, project: string): Promise<LogRow[]> => {
    const rows = await db.activityLog.findMany({
      where: { workspace, project: { equals: project, not: WORKSPACE_AUDIT_SCOPE } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return rows.map((r) => ({
      id: r.id,
      actor: r.actor,
      action: r.action,
      target: r.target,
      createdAt: r.createdAt.toISOString(),
    }));
  },
});

/** Cache the DATA (timestamps); render "x min ago" per request, outside the cache. */
export async function getProjectActivityLog(
  workspace: string,
  project: string,
): Promise<LogEntry[]> {
  const rows = await getProjectActivityRows(workspace, project);
  const now = new Date();
  return rows.map((r) => ({
    id: r.id,
    actor: r.actor,
    action: r.action,
    target: r.target,
    time: timeAgo(new Date(r.createdAt), now),
  }));
}
