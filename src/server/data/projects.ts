import "server-only";

import { z } from "zod";

import type { TaskDetails } from "@/features/projects/types";
import { db } from "@/lib/db";
import { isoDate } from "@/lib/format";
import { parseDataInput } from "@/server/data/validation";

const workspaceSlug = z.string().trim().min(1).max(80);
const projectSlug = z.string().trim().min(1).max(80);
const id = z.string().trim().min(1).max(191);
const dateInput = z
  .string()
  .trim()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)));
const taskStatus = z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]);
const taskPriority = z.enum(["LOW", "MEDIUM", "HIGH"]);
const dependencyIds = z
  .array(id)
  .max(200)
  .refine((values) => new Set(values).size === values.length);

export async function findWorkspaceIdBySlug(
  slug: string,
): Promise<{ id: string } | null> {
  const input = parseDataInput(z.object({ slug: workspaceSlug }), { slug });
  return db.workspace.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
}

export async function findWorkspaceLabelByName(
  workspaceId: string,
  name: string,
): Promise<{ id: string } | null> {
  const input = parseDataInput(
    z.object({
      workspaceId: id,
      name: z.string().trim().min(2).max(32),
    }),
    { workspaceId, name },
  );
  return db.workspaceLabel.findFirst({
    where: { workspaceId: input.workspaceId, name: input.name },
    select: { id: true },
  });
}

export async function createWorkspaceLabelRecord(input: {
  workspaceId: string;
  name: string;
  color: "VIOLET" | "BLUE" | "LIME" | "AMBER" | "ROSE" | "SLATE";
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      workspaceId: id,
      name: z.string().trim().min(2).max(32),
      color: z.enum(["VIOLET", "BLUE", "LIME", "AMBER", "ROSE", "SLATE"]),
    }),
    input,
  );
  await db.workspaceLabel.create({ data });
}

export async function deleteWorkspaceLabelRecord(
  workspaceId: string,
  labelId: string,
): Promise<boolean> {
  const input = parseDataInput(z.object({ workspaceId: id, labelId: id }), {
    workspaceId,
    labelId,
  });
  const deleted = await db.workspaceLabel.deleteMany({
    where: { id: input.labelId, workspaceId: input.workspaceId },
  });
  return deleted.count === 1;
}

export async function isProjectSlugTaken(
  workspaceId: string,
  slug: string,
): Promise<boolean> {
  const input = parseDataInput(z.object({ workspaceId: id, slug: projectSlug }), {
    workspaceId,
    slug,
  });
  return Boolean(
    await db.project.findFirst({
      where: { workspaceId: input.workspaceId, slug: input.slug },
      select: { id: true },
    }),
  );
}

export async function findMemberInWorkspace(
  workspaceId: string,
  memberId: string,
): Promise<{ id: string } | null> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.member.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId },
    select: { id: true },
  });
}

export async function findMemberIdsInWorkspace(
  workspaceId: string,
  memberIds: string[],
): Promise<{ id: string }[]> {
  const input = parseDataInput(
    z.object({ workspaceId: id, memberIds: z.array(id).max(200) }),
    { workspaceId, memberIds },
  );
  return db.member.findMany({
    where: { id: { in: input.memberIds }, workspaceId: input.workspaceId },
    select: { id: true },
  });
}

export async function createProjectRecord(input: {
  workspaceId: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  status: "PLANNING" | "ACTIVE" | "DONE";
  isPublic: boolean;
  dueDate: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      workspaceId: id,
      ownerId: id,
      name: z.string().trim().min(2).max(80),
      slug: projectSlug,
      description: z.string().trim().max(300),
      status: z.enum(["PLANNING", "ACTIVE", "DONE"]),
      isPublic: z.boolean(),
      dueDate: dateInput,
    }),
    input,
  );
  await db.project.create({
    data: {
      workspaceId: data.workspaceId,
      ownerId: data.ownerId,
      name: data.name,
      slug: data.slug,
      description: data.description,
      status: data.status,
      isPublic: data.isPublic,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      tasks: {
        create: [
          { title: "Define the scope", status: "TODO", position: 0 },
          { title: "Build the first version", status: "IN_PROGRESS", position: 0 },
          { title: "Kick off", status: "DONE", position: 0 },
        ],
      },
    },
  });
}

export async function deleteProjectRecord(
  workspace: string,
  slug: string,
): Promise<void> {
  const input = parseDataInput(
    z.object({ workspace: workspaceSlug, slug: projectSlug }),
    { workspace, slug },
  );
  await db.project.deleteMany({
    where: { slug: input.slug, workspace: { slug: input.workspace } },
  });
}

export async function findProjectScope(
  workspace: string,
  slug: string,
): Promise<{ id: string; workspaceId: string } | null> {
  const input = parseDataInput(
    z.object({ workspace: workspaceSlug, slug: projectSlug }),
    { workspace, slug },
  );
  return db.project.findFirst({
    where: { slug: input.slug, workspace: { slug: input.workspace } },
    select: { id: true, workspaceId: true },
  });
}

export async function findProjectIdInWorkspace(
  workspaceId: string,
  slug: string,
): Promise<{ id: string } | null> {
  const input = parseDataInput(z.object({ workspaceId: id, slug: projectSlug }), {
    workspaceId,
    slug,
  });
  return db.project.findFirst({
    where: { workspaceId: input.workspaceId, slug: input.slug },
    select: { id: true },
  });
}

export async function findProjectDependencyGraph(
  projectId: string,
): Promise<{ id: string; dependencies: { dependsOnId: string }[] }[]> {
  const input = parseDataInput(z.object({ projectId: id }), { projectId });
  return db.task.findMany({
    where: { projectId: input.projectId },
    select: { id: true, dependencies: { select: { dependsOnId: true } } },
  });
}

export async function createTaskRecord(input: {
  projectId: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  assigneeId: string;
  dueDate: string;
  labelIds: string[];
  dependencyIds: string[];
}): Promise<string> {
  const data = parseDataInput(
    z.object({
      projectId: id,
      title: z.string().trim().min(2).max(120),
      description: z.string().trim().max(4000),
      priority: taskPriority,
      assigneeId: z.string().max(191),
      dueDate: dateInput,
      labelIds: z
        .array(id)
        .max(20)
        .refine((ids) => new Set(ids).size === ids.length),
      dependencyIds,
    }),
    input,
  );
  return db.$transaction(async (tx) => {
    const bottom = await tx.task.aggregate({
      where: { projectId: data.projectId, status: "TODO" },
      _max: { position: true },
    });
    const created = await tx.task.create({
      data: {
        projectId: data.projectId,
        title: data.title,
        description: data.description,
        priority: data.priority,
        assigneeId: data.assigneeId || null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        position: (bottom._max.position ?? -1) + 1,
      },
      select: { id: true },
    });
    if (data.dependencyIds.length > 0) {
      await tx.taskDependency.createMany({
        data: data.dependencyIds.map((dependsOnId) => ({
          taskId: created.id,
          dependsOnId,
        })),
      });
    }
    if (data.labelIds.length > 0) {
      await tx.taskLabelAssignment.createMany({
        data: data.labelIds.map((labelId) => ({ taskId: created.id, labelId })),
      });
    }
    return created.id;
  });
}

export async function findProjectLabelIds(
  projectId: string,
  labelIds: string[],
): Promise<{ id: string }[]> {
  const data = parseDataInput(
    z.object({
      projectId: id,
      labelIds: z
        .array(id)
        .max(20)
        .refine((ids) => new Set(ids).size === ids.length),
    }),
    { projectId, labelIds },
  );
  if (data.labelIds.length === 0) return [];
  return db.workspaceLabel.findMany({
    where: {
      id: { in: data.labelIds },
      workspace: { projects: { some: { id: data.projectId } } },
    },
    select: { id: true },
  });
}

const actionItemsSchema = z
  .array(
    z.object({
      title: z.string().trim().min(2).max(120),
      assigneeId: z.string().max(191),
      dueDate: dateInput,
      priority: taskPriority,
    }),
  )
  .min(1)
  .max(20);

export async function createTasksFromActionItems(
  projectId: string,
  actionItems: z.input<typeof actionItemsSchema>,
): Promise<{ id: string; title: string; assigneeId: string | null }[]> {
  const input = parseDataInput(
    z.object({ projectId: id, actionItems: actionItemsSchema }),
    { projectId, actionItems },
  );
  return db.$transaction(async (tx) => {
    const bottom = await tx.task.aggregate({
      where: { projectId: input.projectId, status: "TODO" },
      _max: { position: true },
    });
    const created: { id: string; title: string; assigneeId: string | null }[] = [];
    for (const [index, item] of input.actionItems.entries()) {
      const task = await tx.task.create({
        data: {
          projectId: input.projectId,
          title: item.title,
          status: "TODO",
          priority: item.priority,
          assigneeId: item.assigneeId || null,
          dueDate: item.dueDate ? new Date(item.dueDate) : null,
          position: (bottom._max.position ?? -1) + index + 1,
        },
        select: { id: true, title: true, assigneeId: true },
      });
      created.push(task);
    }
    return created;
  });
}

export async function findTaskForEdit(input: {
  taskId: string;
  workspace: string;
  project: string;
}): Promise<{
  id: string;
  title: string;
  projectId: string;
  assigneeId: string | null;
} | null> {
  const data = parseDataInput(
    z.object({ taskId: id, workspace: workspaceSlug, project: projectSlug }),
    input,
  );
  return db.task.findFirst({
    where: {
      id: data.taskId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: { id: true, title: true, projectId: true, assigneeId: true },
  });
}

export async function findTaskDetailsRecord(input: {
  taskId: string;
  workspace: string;
  project: string;
}): Promise<TaskDetails | null> {
  const data = parseDataInput(
    z.object({ taskId: id, workspace: workspaceSlug, project: projectSlug }),
    input,
  );
  const task = await db.task.findFirst({
    where: {
      id: data.taskId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      dueDate: true,
      position: true,
      createdAt: true,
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
      comments: {
        orderBy: { createdAt: "asc" },
        select: { id: true, authorName: true, body: true, createdAt: true },
      },
    },
  });
  if (!task) return null;

  const activity = await db.activityLog.findMany({
    where: {
      workspace: data.workspace,
      project: data.project,
      taskId: data.taskId,
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { id: true, actor: true, action: true, target: true, createdAt: true },
  });

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assignee: task.assignee?.name ?? null,
    due: isoDate(task.dueDate),
    labels: task.labelAssignments.map(({ label }) => label),
    position: task.position,
    dependencies: task.dependencies.map(({ dependsOn }) => dependsOn),
    createdAt: task.createdAt.toISOString(),
    comments: task.comments.map((comment) => ({
      ...comment,
      createdAt: comment.createdAt.toISOString(),
    })),
    activity: activity.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function createTaskCommentRecord(input: {
  taskId: string;
  authorName: string;
  body: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      taskId: id,
      authorName: z.string().trim().min(1).max(120),
      body: z.string().trim().min(1).max(2000),
    }),
    input,
  );
  await db.taskComment.create({ data });
}

export async function findMemberInProjectWorkspace(
  projectId: string,
  memberId: string,
): Promise<{ id: string } | null> {
  const input = parseDataInput(z.object({ projectId: id, memberId: id }), {
    projectId,
    memberId,
  });
  return db.member.findFirst({
    where: {
      id: input.memberId,
      workspace: { projects: { some: { id: input.projectId } } },
    },
    select: { id: true },
  });
}

export async function updateTaskRecord(input: {
  taskId: string;
  workspace: string;
  project: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  assigneeId: string;
  dueDate: string;
  labelIds: string[];
  dependencyIds: string[];
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      taskId: id,
      workspace: workspaceSlug,
      project: projectSlug,
      title: z.string().trim().min(2).max(120),
      description: z.string().trim().max(4000),
      priority: taskPriority,
      assigneeId: z.string().max(191),
      dueDate: dateInput,
      labelIds: z
        .array(id)
        .max(20)
        .refine((ids) => new Set(ids).size === ids.length),
      dependencyIds,
    }),
    input,
  );
  await db.$transaction(async (tx) => {
    const updated = await tx.task.updateMany({
      where: {
        id: data.taskId,
        project: { slug: data.project, workspace: { slug: data.workspace } },
      },
      data: {
        title: data.title,
        description: data.description,
        priority: data.priority,
        assigneeId: data.assigneeId || null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
      },
    });
    if (updated.count !== 1)
      throw new Error("The task no longer exists in this project.");
    await tx.taskDependency.deleteMany({ where: { taskId: data.taskId } });
    await tx.taskLabelAssignment.deleteMany({ where: { taskId: data.taskId } });
    if (data.dependencyIds.length > 0) {
      await tx.taskDependency.createMany({
        data: data.dependencyIds.map((dependsOnId) => ({
          taskId: data.taskId,
          dependsOnId,
        })),
      });
    }
    if (data.labelIds.length > 0) {
      await tx.taskLabelAssignment.createMany({
        data: data.labelIds.map((labelId) => ({
          taskId: data.taskId,
          labelId,
        })),
      });
    }
  });
}

export async function moveTaskToStatus(input: {
  workspace: string;
  project: string;
  taskId: string;
  status: z.infer<typeof taskStatus>;
}): Promise<{ id: string; title: string; status: string; projectId: string } | null> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      taskId: id,
      status: taskStatus,
    }),
    input,
  );
  return db.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: {
        id: data.taskId,
        project: { slug: data.project, workspace: { slug: data.workspace } },
      },
      select: { id: true, title: true, status: true, projectId: true },
    });
    if (!task) return null;
    const bottom = await tx.task.aggregate({
      where: { projectId: task.projectId, status: data.status },
      _max: { position: true },
    });
    const updated = await tx.task.updateMany({
      where: {
        id: data.taskId,
        project: { slug: data.project, workspace: { slug: data.workspace } },
      },
      data: { status: data.status, position: (bottom._max.position ?? -1) + 1 },
    });
    if (updated.count !== 1)
      throw new Error("The task no longer exists in this project.");
    return task;
  });
}

export async function findTasksForMove(
  workspace: string,
  project: string,
  taskIds: string[],
): Promise<{ id: string; title: string; status: string }[]> {
  const input = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      taskIds: z.array(id).max(800),
    }),
    { workspace, project, taskIds },
  );
  return db.task.findMany({
    where: {
      id: { in: input.taskIds },
      project: { slug: input.project, workspace: { slug: input.workspace } },
    },
    select: { id: true, title: true, status: true },
  });
}

export async function saveTaskOrder(
  workspace: string,
  project: string,
  updates: {
    id: string;
    status: z.infer<typeof taskStatus>;
    position: number;
  }[],
): Promise<void> {
  const input = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      updates: z
        .array(
          z.object({
            id,
            status: taskStatus,
            position: z.number().int().nonnegative(),
          }),
        )
        .max(800),
    }),
    { workspace, project, updates },
  );
  await db.$transaction(async (tx) => {
    for (const update of input.updates) {
      const saved = await tx.task.updateMany({
        where: {
          id: update.id,
          project: {
            slug: input.project,
            workspace: { slug: input.workspace },
          },
        },
        data: { status: update.status, position: update.position },
      });
      if (saved.count !== 1) throw new Error("A task no longer exists in this project.");
    }
  });
}

export async function findTaskForDelete(input: {
  workspace: string;
  project: string;
  taskId: string;
}): Promise<{ id: string; title: string } | null> {
  const data = parseDataInput(
    z.object({ workspace: workspaceSlug, project: projectSlug, taskId: id }),
    input,
  );
  return db.task.findFirst({
    where: {
      id: data.taskId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: { id: true, title: true },
  });
}

export async function deleteTaskRecord(input: {
  workspace: string;
  project: string;
  taskId: string;
}): Promise<boolean> {
  const data = parseDataInput(
    z.object({ workspace: workspaceSlug, project: projectSlug, taskId: id }),
    input,
  );
  const deleted = await db.task.deleteMany({
    where: {
      id: data.taskId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
  });
  return deleted.count === 1;
}
