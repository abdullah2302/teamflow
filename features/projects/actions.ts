"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireMember } from "@/lib/auth";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { slugify } from "@/lib/slug";
import {
  notifyTaskAssigned,
  notifyUnblockedTasks,
} from "@/features/notifications/service";
import {
  createWorkspaceLabelRecord,
  createProjectRecord,
  createTaskRecord,
  createTaskCommentRecord,
  createTasksFromActionItems,
  deleteProjectRecord,
  deleteTaskRecord,
  deleteWorkspaceLabelRecord,
  findMemberIdsInWorkspace,
  findMemberInProjectWorkspace,
  findMemberInWorkspace,
  findProjectDependencyGraph,
  findProjectLabelIds,
  findProjectScope,
  findWorkspaceIdBySlug,
  findWorkspaceLabelByName,
  findTaskForDelete,
  findTaskDetailsRecord,
  findTaskForEdit,
  findTasksForMove,
  isProjectSlugTaken,
  moveTaskToStatus,
  saveTaskOrder,
  updateTaskRecord,
} from "@/server/data/projects";
import { logProjectActivity } from "@/server/data/audit";

import { createsDependencyCycle } from "./dependencies";
import {
  invalidateProjectData,
  invalidateProjectList,
  invalidateWorkspaceLabels,
} from "./invalidate";
import {
  createProjectSchema,
  createTaskSchema,
  editTaskSchema,
  meetingActionItemsSchema,
  parseMoveColumns,
  taskStatusSchema,
  taskCommentSchema,
  workspaceLabelSchema,
} from "./schemas";
import type { ActionResult, TaskDetails, TaskStatus } from "./types";

// "crash" is a demo route that always throws; "fail-move" makes moveTasks return an
// error so the optimistic rollback + toast can be seen. Neither is a real project.
const RESERVED_SLUGS = new Set(["new", "crash", "fail-move"]);

/** Every task mutation returns this typed shape: { ok } or { ok:false, error }. */
const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

async function dependencySelectionError(
  projectId: string,
  taskId: string | null,
  dependencyIds: string[],
): Promise<string | null> {
  if (taskId && dependencyIds.includes(taskId)) return "A task cannot depend on itself.";

  const projectTasks = await findProjectDependencyGraph(projectId);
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

function submittedLabelIds(formData: FormData): unknown[] {
  return formData.getAll("labelIds");
}

function refreshNotificationCount(workspaceSlug: string): void {
  revalidatePath(`/app/${workspaceSlug}`, "layout");
}

async function uniqueProjectSlug(workspaceId: string, name: string): Promise<string> {
  const base = slugify(name) || "project";
  const root = RESERVED_SLUGS.has(base) ? `${base}-project` : base;
  let slug = root;
  let n = 2;
  while (await isProjectSlugTaken(workspaceId, slug)) {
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

  const workspace = await findWorkspaceIdBySlug(workspaceSlug);
  if (!workspace)
    return { status: "error", message: "This team no longer exists.", values };

  const { name, description, status, dueDate, ownerId, isPublic } = parsed.data;

  // The owner must belong to this team: never trust an id that came from the browser.
  const owner = await findMemberInWorkspace(workspace.id, ownerId);
  if (!owner)
    return {
      status: "error",
      errors: { ownerId: "Choose a member of this team." },
      values,
    };

  const slug = await uniqueProjectSlug(workspace.id, name);
  try {
    await createProjectRecord({
      workspaceId: workspace.id,
      ownerId: owner.id,
      name,
      slug,
      description,
      status,
      isPublic,
      dueDate,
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
  await deleteProjectRecord(workspaceSlug, projectSlug);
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
  const rawLabelIds = submittedLabelIds(formData);
  values.dependencyIds = rawDependencyIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  values.labelIds = rawLabelIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  const parsed = createTaskSchema.safeParse({
    ...values,
    labelIds: rawLabelIds,
    dependencyIds: rawDependencyIds,
  });
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const project = await findProjectScope(workspaceSlug, projectSlug);
  if (!project)
    return { status: "error", message: "This project no longer exists.", values };

  const assignedLabels = await findProjectLabelIds(project.id, parsed.data.labelIds);
  if (assignedLabels.length !== parsed.data.labelIds.length)
    return {
      status: "error",
      errors: { labelIds: "Choose labels from this workspace." },
      values,
    };

  const { title, priority, assigneeId, dueDate, dependencyIds } = parsed.data;

  const dependencyError = await dependencySelectionError(project.id, null, dependencyIds);
  if (dependencyError)
    return {
      status: "error",
      errors: { dependencyIds: dependencyError },
      values,
    };

  if (assigneeId) {
    const member = await findMemberInWorkspace(project.workspaceId, assigneeId);
    if (!member)
      return {
        status: "error",
        errors: { assigneeId: "Choose a member of this team." },
        values,
      };
  }

  let taskId: string;
  try {
    taskId = await createTaskRecord({
      projectId: project.id,
      title,
      description: parsed.data.description,
      priority,
      assigneeId,
      dueDate,
      labelIds: parsed.data.labelIds,
      dependencyIds,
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

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "created",
    title,
    taskId,
  );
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

  const project = await findProjectScope(workspaceSlug, projectSlug);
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
    const members = await findMemberIdsInWorkspace(project.workspaceId, assigneeIds);
    if (members.length !== assigneeIds.length)
      return {
        status: "error",
        message: "Choose an owner from this workspace for each action item.",
        values,
      };
  }

  let createdTasks: { id: string; title: string; assigneeId: string | null }[];
  try {
    createdTasks = await createTasksFromActionItems(project.id, parsed.data);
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
      logProjectActivity(
        workspaceSlug,
        projectSlug,
        access.user.name,
        "created from meeting template",
        task.title,
        task.id,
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
  const rawLabelIds = submittedLabelIds(formData);
  values.dependencyIds = rawDependencyIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  values.labelIds = rawLabelIds
    .filter((id): id is string => typeof id === "string")
    .join(",");
  const parsed = editTaskSchema.safeParse({
    ...values,
    description: values.description ?? "",
    labelIds: rawLabelIds,
    dependencyIds: rawDependencyIds,
  });
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const { taskId, title, priority, assigneeId, dueDate, dependencyIds } = parsed.data;

  // Scope every write through the relations: a task can only be edited inside its own
  // project and team, so an attacker-supplied id from another team matches nothing.
  const existing = await findTaskForEdit({
    taskId,
    workspace: workspaceSlug,
    project: projectSlug,
  });
  if (!existing)
    return { status: "error", message: "This task no longer exists.", values };

  const assignedLabels = await findProjectLabelIds(
    existing.projectId,
    parsed.data.labelIds,
  );
  if (assignedLabels.length !== parsed.data.labelIds.length)
    return {
      status: "error",
      errors: { labelIds: "Choose labels from this workspace." },
      values,
    };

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
    const member = await findMemberInProjectWorkspace(existing.projectId, assigneeId);
    if (!member)
      return {
        status: "error",
        errors: { assigneeId: "Choose a member of this team." },
        values,
      };
  }

  try {
    await updateTaskRecord({
      taskId: existing.id,
      workspace: workspaceSlug,
      project: projectSlug,
      title,
      description: parsed.data.description,
      priority,
      assigneeId,
      dueDate,
      labelIds: parsed.data.labelIds,
      dependencyIds,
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
  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    what,
    title,
    existing.id,
  );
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
  const task = await moveTaskToStatus({
    workspace: workspaceSlug,
    project: projectSlug,
    taskId,
    status: next,
  });
  if (!task) return;

  if (task.status !== "DONE" && next === "DONE")
    await notifyUnblockedTasks({
      workspaceId: access.workspace.id,
      workspaceSlug,
      projectSlug,
      completedTaskIds: [task.id],
    });
  if (task.status !== "DONE" && next === "DONE") refreshNotificationCount(workspaceSlug);
  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    `moved to ${next.toLowerCase().replace("_", " ")}`,
    task.title,
    task.id,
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
  const owned = await findTasksForMove(workspaceSlug, projectSlug, requestedIds);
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
    await saveTaskOrder(
      workspaceSlug,
      projectSlug,
      updates.map(({ id, data }) => ({
        id,
        status: data.status,
        position: data.position,
      })),
    );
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
        await logProjectActivity(
          workspaceSlug,
          projectSlug,
          access.user.name,
          `moved to ${status.toLowerCase().replace("_", " ")}`,
          t.title,
          t.id,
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
  const task = await findTaskForDelete({
    taskId,
    workspace: workspaceSlug,
    project: projectSlug,
  });
  if (!task) return fail("This task no longer exists.");

  const deleted = await deleteTaskRecord({
    taskId: task.id,
    workspace: workspaceSlug,
    project: projectSlug,
  });
  if (!deleted) return fail("This task no longer exists.");
  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "deleted",
    task.title,
    task.id,
  );
  invalidateProjectData(workspaceSlug, projectSlug, "task deleted");
  return ok;
}

export async function getTaskDetails(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
): Promise<TaskDetails | null> {
  await requireMember(workspaceSlug);
  return findTaskDetailsRecord({
    taskId,
    workspace: workspaceSlug,
    project: projectSlug,
  });
}

export async function addTaskComment(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
  body: string,
): Promise<ActionResult> {
  const access = await requireMember(workspaceSlug);
  const parsed = taskCommentSchema.safeParse(body);
  if (!parsed.success)
    return fail(parsed.error.issues[0]?.message ?? "Write a valid comment.");

  const task = await findTaskForEdit({
    taskId,
    workspace: workspaceSlug,
    project: projectSlug,
  });
  if (!task) return fail("This task no longer exists.");

  try {
    await createTaskCommentRecord({
      taskId: task.id,
      authorName: access.user.name,
      body: parsed.data,
    });
  } catch (error) {
    console.error("[addTaskComment]", error);
    return fail("Could not post your comment. Please try again.");
  }

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "commented",
    task.title,
    task.id,
  );
  invalidateProjectData(workspaceSlug, projectSlug, "task comment added");
  return ok;
}

export async function createWorkspaceLabel(
  workspaceSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const parsed = workspaceLabelSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const existing = await findWorkspaceLabelByName(access.workspace.id, parsed.data.name);
  if (existing)
    return {
      status: "error",
      errors: { name: "A label with this name already exists." },
      values,
    };

  try {
    await createWorkspaceLabelRecord({
      workspaceId: access.workspace.id,
      ...parsed.data,
    });
  } catch (error) {
    console.error("[createWorkspaceLabel]", error);
    return {
      status: "error",
      message: "Could not create the label. Please try again.",
      values,
    };
  }

  invalidateWorkspaceLabels(workspaceSlug, "workspace task label created");
  return { status: "success", message: "Label created." };
}

export async function deleteWorkspaceLabel(
  workspaceSlug: string,
  labelId: string,
): Promise<ActionResult> {
  const access = await requireMember(workspaceSlug);
  try {
    const deleted = await deleteWorkspaceLabelRecord(access.workspace.id, labelId);
    if (!deleted) return fail("This label no longer exists.");
  } catch (error) {
    console.error("[deleteWorkspaceLabel]", error);
    return fail("Could not delete the label. Please try again.");
  }

  invalidateWorkspaceLabels(workspaceSlug, "workspace task label deleted");
  return ok;
}
