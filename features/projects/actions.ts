"use server";

import { redirect } from "next/navigation";

import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { slugify } from "@/lib/slug";

import { invalidateProjectData, invalidateProjectList } from "./invalidate";
import {
  createProjectSchema,
  createTaskSchema,
  editTaskSchema,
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
    await db.activityLog.create({ data: { workspace: workspaceSlug, project: projectSlug, actor, action, target } });
  } catch (error) {
    console.error("[logActivity]", error);
  }
}

/** Every task mutation returns this typed shape: { ok } or { ok:false, error }. */
const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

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
  const parsed = createTaskSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const project = await db.project.findFirst({
    where: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    select: { id: true, workspaceId: true },
  });
  if (!project)
    return { status: "error", message: "This project no longer exists.", values };

  const { title, priority, assigneeId, dueDate } = parsed.data;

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
    const bottom = await db.task.aggregate({
      where: { projectId: project.id, status: "TODO" },
      _max: { position: true },
    });
    await db.task.create({
      data: {
        projectId: project.id,
        title,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        position: (bottom._max.position ?? -1) + 1,
      },
    });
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
  const parsed = editTaskSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const { taskId, title, priority, assigneeId, dueDate } = parsed.data;

  // Scope every write through the relations: a task can only be edited inside its own
  // project and team, so an attacker-supplied id from another team matches nothing.
  const existing = await db.task.findFirst({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    select: { id: true, title: true, projectId: true },
  });
  if (!existing)
    return { status: "error", message: "This task no longer exists.", values };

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
    await db.task.update({
      where: { id: existing.id },
      data: {
        title,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
    });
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
      for (const u of updates) await tx.task.update({ where: { id: u.id }, data: u.data });
    });
  } catch (error) {
    console.error("[moveTasks]", error);
    return fail("Could not save the new order. The board was reverted.");
  }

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
