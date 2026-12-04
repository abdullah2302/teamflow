"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { slugify } from "@/lib/slug";
import {
  notifyTaskAssigned,
  notifyUnblockedTasks,
} from "@/features/notifications/service";

import { createsDependencyCycle } from "./dependencies";
import { invalidateProjectData, invalidateProjectList } from "./invalidate";
import {
  createProjectSchema,
  createTaskSchema,
  editTaskSchema,
  meetingActionItemsSchema,
  parseMoveColumns,
  taskStatusSchema,
} from "./schemas";
import type { ActionResult, TaskStatus } from "./types";

// "crash" is a demo route that always throws; "fail-move" makes moveTasks return an
// error so the optimistic rollback + toast can be seen. Neither is a real project.
const RESERVED_SLUGS = new Set(["new", "crash", "fail-move"]);

/** Record who did what when. Never let an audit-write break the mutation itself. */
async function logActivity(
  workspaceSlug: string,
  projectSlug: string,
  actor: string,
  action: string,
  target: string,
): Promise<void> {
  try {
    await db.activityLog.create({
      data: { workspace: workspaceSlug, project: projectSlug, actor, action, target },
    });
  } catch (error) {
    console.error("[logActivity]", error);
  }
}

/** Every task mutation returns this typed shape: { ok } or { ok:false, error }. */
const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

async function dependencySelectionError(
  projectId: string,
  taskId: string | null,
  dependencyIds: string[],
): Promise<string | null> {
  if (taskId && dependencyIds.includes(taskId)) return "A task cannot depend on itself.";

  const projectTasks = await db.task.findMany({
    where: { projectId },
    select: {
      id: true,
      dependencies: { select: { dependsOnId: true } },
    },
  });
  const taskIds = new Set(projectTasks.map((task) => task.id));
  if (dependencyIds.some((id) => !taskIds.has(id)))
    return "Choose dependencies from this project.";

  if (taskId) {
    const graph = new Map(
      projectTasks.map((task) => [
        task.id,
        task.dependencies.map((dependency) => dependency.dependsOnId),
      ]),
    );
    if (createsDependencyCycle(taskId, dependencyIds, graph))
      return "These dependencies would create a cycle.";
  }

  return null;
}

function submittedDependencyIds(formData: FormData): unknown[] {
  return formData.getAll("dependencyIds");
}

function refreshNotificationCount(workspaceSlug: string): void {
  revalidatePath(`/app/${workspaceSlug}`, "layout");
}

async function uniqueProjectSlug(workspaceId: string, name: string): Promise<string> {
  const base = slugify(name) || "project";
  const root = RESERVED_SLUGS.has(base) ? `${base}-project` : base;
  let slug = root;
  let n = 2;
  while (
    await db.project.findFirst({ where: { workspaceId, slug }, select: { id: true } })
  ) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

export async function createProject(
  workspaceSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMember(workspaceSlug); // must be signed in AND a member of this team
  const values = formValues(formData);
  const parsed = createProjectSchema.safeParse({
    ...values,
    isPublic: values.isPublic === "on",
  });
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const workspace = await db.workspace.findUnique({
    where: { slug: workspaceSlug },
    select: { id: true },
  });
  if (!workspace)
    return { status: "error", message: "This team no longer exists.", values };

  const { name, description, status, dueDate, ownerId, isPublic } = parsed.data;

  // The owner must belong to this team: never trust an id that came from the browser.
  const owner = await db.member.findFirst({
    where: { id: ownerId, workspaceId: workspace.id },
    select: { id: true },
  });
  if (!owner)
    return {
      status: "error",
      errors: { ownerId: "Choose a member of this team." },
      values,
    };

  const slug = await uniqueProjectSlug(workspace.id, name);
  try {
    await db.project.create({
      data: {
        workspaceId: workspace.id,
        ownerId: owner.id,
        name,
        slug,
        description,
        status,
        isPublic,
        dueDate: dueDate ? new Date(dueDate) : null,
        // A few starter tasks so every column has something to drag.
        tasks: {
          create: [
            { title: "Define the scope", status: "TODO", position: 0 },
            { title: "Build the first version", status: "IN_PROGRESS", position: 0 },
            { title: "Kick off", status: "DONE", position: 0 },
          ],
        },
      },
    });
  } catch (error) {
    console.error("[createProject]", error);
    return {
      status: "error",
      message: "Could not create the project. Please try again.",
      values,
    };
  }

  invalidateProjectList(workspaceSlug, `project created: ${slug}`);
  redirect(`/app/${workspaceSlug}/projects/${slug}`);
}

export async function deleteProject(
  workspaceSlug: string,
  projectSlug: string,
): Promise<void> {
  const access = await requireMember(workspaceSlug);
  if (!access.canManage) throw new Error("Only owners and admins can delete projects.");
  await db.project.deleteMany({
    where: { slug: projectSlug, workspace: { slug: workspaceSlug } }, // tasks cascade
  });
  invalidateProjectData(workspaceSlug, projectSlug, "project deleted");
  invalidateProjectList(workspaceSlug, "project deleted");
  redirect(`/app/${workspaceSlug}/projects`);
}

export async function createTask(
  workspaceSlug: string,
  projectSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug); // auth + team membership checked INSIDE the action
  const values = formValues(formData);
  const rawDependencyIds = submittedDependencyIds(formData);
  values.dependencyIds = rawDependencyIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  const parsed = createTaskSchema.safeParse({
    ...values,
    dependencyIds: rawDependencyIds,
  });
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const project = await db.project.findFirst({
    where: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    select: { id: true, workspaceId: true },
  });
  if (!project)
    return { status: "error", message: "This project no longer exists.", values };

  const { title, priority, assigneeId, dueDate, dependencyIds } = parsed.data;

  const dependencyError = await dependencySelectionError(project.id, null, dependencyIds);
  if (dependencyError)
    return {
      status: "error",
      errors: { dependencyIds: dependencyError },
      values,
    };

  if (assigneeId) {
    const member = await db.member.findFirst({
      where: { id: assigneeId, workspaceId: project.workspaceId },
      select: { id: true },
    });
    if (!member)
      return {
        status: "error",
        errors: { assigneeId: "Choose a member of this team." },
        values,
      };
  }

  try {
    // New tasks go to the bottom of their column.
    await db.$transaction(async (tx) => {
      const bottom = await tx.task.aggregate({
        where: { projectId: project.id, status: "TODO" },
        _max: { position: true },
      });
      const created = await tx.task.create({
        data: {
          projectId: project.id,
          title,
          priority,
          assigneeId: assigneeId || null,
          dueDate: dueDate ? new Date(dueDate) : null,
          position: (bottom._max.position ?? -1) + 1,
        },
        select: { id: true },
      });
      if (dependencyIds.length > 0) {
        await tx.taskDependency.createMany({
          data: dependencyIds.map((dependsOnId) => ({
            taskId: created.id,
            dependsOnId,
          })),
        });
      }
    });
    if (assigneeId)
      await notifyTaskAssigned({
        workspaceId: project.workspaceId,
        memberId: assigneeId,
        taskTitle: title,
        workspaceSlug,
        projectSlug,
      });
    if (assigneeId) refreshNotificationCount(workspaceSlug);
  } catch (error) {
    console.error("[createTask]", error);
    return {
      status: "error",
      message: "Could not add the task. Please try again.",
      values,
    };
  }

  await logActivity(workspaceSlug, projectSlug, access.user.name, "created", title);
  invalidateProjectData(workspaceSlug, projectSlug, "task created");
  return { status: "success", message: "Task added." };
}

export async function createTasksFromMeeting(
  workspaceSlug: string,
  projectSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  let actionItems: unknown;
  try {
    actionItems = JSON.parse(values.actionItemsJson ?? "");
  } catch {
    return {
      status: "error",
      message: "The action items are invalid. Please review them and try again.",
      values,
    };
  }

  const parsed = meetingActionItemsSchema.safeParse(actionItems);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Add valid action items.",
      values,
    };
  }

  const project = await db.project.findFirst({
    where: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    select: { id: true, workspaceId: true },
  });
  if (!project)
    return {
      status: "error",
      message: "This project no longer exists.",
      values,
    };

  const assigneeIds = [
    ...new Set(
      parsed.data
        .map((item) => item.assigneeId)
        .filter((memberId) => memberId.length > 0),
    ),
  ];
  if (assigneeIds.length > 0) {
    const members = await db.member.findMany({
      where: { id: { in: assigneeIds }, workspaceId: project.workspaceId },
      select: { id: true },
    });
    if (members.length !== assigneeIds.length)
      return {
        status: "error",
        message: "Choose an owner from this workspace for each action item.",
        values,
      };
  }

  let createdTasks: { title: string; assigneeId: string | null }[];
  try {
    createdTasks = await db.$transaction(async (tx) => {
      const bottom = await tx.task.aggregate({
        where: { projectId: project.id, status: "TODO" },
        _max: { position: true },
      });
      const created: { title: string; assigneeId: string | null }[] = [];
      for (const [index, item] of parsed.data.entries()) {
        const task = await tx.task.create({
          data: {
            projectId: project.id,
            title: item.title,
            status: "TODO",
            priority: item.priority,
            assigneeId: item.assigneeId || null,
            dueDate: item.dueDate ? new Date(item.dueDate) : null,
            position: (bottom._max.position ?? -1) + index + 1,
          },
          select: { title: true, assigneeId: true },
        });
        created.push(task);
      }
      return created;
    });
  } catch (error) {
    console.error("[createTasksFromMeeting]", error);
    return {
      status: "error",
      message: "Could not add the action items. Please try again.",
      values,
    };
  }

  await Promise.all(
    createdTasks.flatMap((task) => [
      logActivity(
        workspaceSlug,
        projectSlug,
        access.user.name,
        "created from meeting template",
        task.title,
      ),
      ...(task.assigneeId
        ? [
            notifyTaskAssigned({
              workspaceId: project.workspaceId,
              memberId: task.assigneeId,
              taskTitle: task.title,
              workspaceSlug,
              projectSlug,
            }),
          ]
        : []),
    ]),
  );
  if (createdTasks.some((task) => task.assigneeId))
    refreshNotificationCount(workspaceSlug);
  invalidateProjectData(workspaceSlug, projectSlug, "meeting action items created");
  return {
    status: "success",
    message: `${createdTasks.length} action item(s) added to the To do column.`,
    values,
  };
}

/**
 * Edit a task from a plain <form> (works with JavaScript disabled: on success the
 * action redirects back to the board; invalid input re-renders the dialog with
 * field-level errors). Returns the typed { ok, error } result for fetch callers.
 */
export async function updateTask(
  workspaceSlug: string,
  projectSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const rawDependencyIds = submittedDependencyIds(formData);
  values.dependencyIds = rawDependencyIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  const parsed = editTaskSchema.safeParse({
    ...values,
    dependencyIds: rawDependencyIds,
  });
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const { taskId, title, priority, assigneeId, dueDate, dependencyIds } = parsed.data;

  // Scope every write through the relations: a task can only be edited inside its own
  // project and team, so an attacker-supplied id from another team matches nothing.
  const existing = await db.task.findFirst({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    select: { id: true, title: true, projectId: true, assigneeId: true },
  });
  if (!existing)
    return { status: "error", message: "This task no longer exists.", values };

  const dependencyError = await dependencySelectionError(
    existing.projectId,
    existing.id,
    dependencyIds,
  );
  if (dependencyError)
    return {
      status: "error",
      errors: { dependencyIds: dependencyError },
      values,
    };

  if (assigneeId) {
    const member = await db.member.findFirst({
      where: {
        id: assigneeId,
        workspace: { projects: { some: { id: existing.projectId } } },
      },
      select: { id: true },
    });
    if (!member)
      return {
        status: "error",
        errors: { assigneeId: "Choose a member of this team." },
        values,
      };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: existing.id },
        data: {
          title,
          priority,
          assigneeId: assigneeId || null,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
      });
      await tx.taskDependency.deleteMany({ where: { taskId: existing.id } });
      if (dependencyIds.length > 0) {
        await tx.taskDependency.createMany({
          data: dependencyIds.map((dependsOnId) => ({
            taskId: existing.id,
            dependsOnId,
          })),
        });
      }
    });
    if (assigneeId && existing.assigneeId !== assigneeId)
      await notifyTaskAssigned({
        workspaceId: access.workspace.id,
        memberId: assigneeId,
        taskTitle: title,
        workspaceSlug,
        projectSlug,
      });
    if (assigneeId && existing.assigneeId !== assigneeId)
      refreshNotificationCount(workspaceSlug);
  } catch (error) {
    console.error("[updateTask]", error);
    return {
      status: "error",
      message: "Could not save the task. Please try again.",
      values,
    };
  }

  const what = existing.title === title ? "updated" : `renamed “${existing.title}” to`;
  await logActivity(workspaceSlug, projectSlug, access.user.name, what, title);
  invalidateProjectData(workspaceSlug, projectSlug, "task updated");
  return { status: "success", message: "Task saved." };
}

/** Move one task with a button (also used as the no-JS fallback inside the board). */
export async function setTaskStatus(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const access = await requireMember(workspaceSlug);
  const next = taskStatusSchema.parse(status);
  const task = await db.task.findFirst({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    select: { id: true, title: true, status: true, projectId: true },
  });
  if (!task) return;

  // Land at the bottom of the destination column.
  const bottom = await db.task.aggregate({
    where: { projectId: task.projectId, status: next },
    _max: { position: true },
  });
  // updateMany + the relation filter means a task can only change inside its own project and team.
  await db.task.updateMany({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    data: { status: next, position: (bottom._max.position ?? -1) + 1 },
  });
  if (task.status !== "DONE" && next === "DONE")
    await notifyUnblockedTasks({
      workspaceId: access.workspace.id,
      workspaceSlug,
      projectSlug,
      completedTaskIds: [task.id],
    });
  if (task.status !== "DONE" && next === "DONE") refreshNotificationCount(workspaceSlug);
  await logActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    `moved to ${next.toLowerCase().replace("_", " ")}`,
    task.title,
  );
  invalidateProjectData(workspaceSlug, projectSlug, "task moved");
}

/**
 * Drag-and-drop persistence: the client sends the FULL ordered id list of every
 * column that changed. The Server Action validates the payload, checks that each id
 * really belongs to this project+team, then writes status+position in one transaction.
 * Returns a typed { ok, error } result so the UI can roll back and toast on failure.
 */
export async function moveTasks(
  workspaceSlug: string,
  projectSlug: string,
  movesJson: string,
): Promise<ActionResult> {
  const access = await requireMember(workspaceSlug);

  // Demo hook: this fake project always rejects moves so rollback + toast are visible.
  if (projectSlug === "fail-move")
    return fail("The board refused the move (demo failure). Your changes were reverted.");

  const columns = parseMoveColumns(movesJson);
  if (!columns) return fail("The move payload was invalid.");

  // Never trust ids from the browser: keep only tasks that exist in THIS project+team.
  const requestedIds = columns.flatMap((c) => c.ids);
  const owned = await db.task.findMany({
    where: {
      id: { in: requestedIds },
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    select: { id: true, title: true, status: true },
  });
  if (owned.length !== new Set(requestedIds).size)
    return fail("Some tasks no longer exist here. The board was refreshed.");

  const byId = new Map(owned.map((t) => [t.id, t]));
  const updates = columns.flatMap(({ status, ids }) =>
    ids.map((id, index) => ({
      id,
      data: { status, position: index },
    })),
  );

  try {
    await db.$transaction(async (tx) => {
      for (const u of updates)
        await tx.task.update({ where: { id: u.id }, data: u.data });
    });
  } catch (error) {
    console.error("[moveTasks]", error);
    return fail("Could not save the new order. The board was reverted.");
  }

  const completedTaskIds = updates
    .filter(({ id, data }) => data.status === "DONE" && byId.get(id)?.status !== "DONE")
    .map(({ id }) => id);
  if (completedTaskIds.length > 0)
    await notifyUnblockedTasks({
      workspaceId: access.workspace.id,
      workspaceSlug,
      projectSlug,
      completedTaskIds,
    });
  if (completedTaskIds.length > 0) refreshNotificationCount(workspaceSlug);

  // One activity entry per task whose column actually changed.
  for (const { status, ids } of columns) {
    for (const id of ids) {
      const t = byId.get(id);
      if (t && t.status !== status)
        await logActivity(
          workspaceSlug,
          projectSlug,
          access.user.name,
          `moved to ${status.toLowerCase().replace("_", " ")}`,
          t.title,
        );
    }
  }

  invalidateProjectData(workspaceSlug, projectSlug, "tasks reordered");
  return ok;
}

export async function deleteTask(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
): Promise<ActionResult> {
  const access = await requireMember(workspaceSlug);
  const task = await db.task.findFirst({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    select: { id: true, title: true },
  });
  if (!task) return fail("This task no longer exists.");

  await db.task.delete({ where: { id: task.id } });
  await logActivity(workspaceSlug, projectSlug, access.user.name, "deleted", task.title);
  invalidateProjectData(workspaceSlug, projectSlug, "task deleted");
  return ok;
}
