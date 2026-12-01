"use server";

import { redirect } from "next/navigation";

import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { slugify } from "@/lib/slug";

import { invalidateProjectData, invalidateProjectList } from "./invalidate";
import { createProjectSchema, createTaskSchema, taskStatusSchema } from "./schemas";
import type { TaskStatus } from "./types";

const RESERVED_SLUGS = new Set(["new", "crash"]);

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
  await requireMember(workspaceSlug);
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
    await db.task.create({
      data: {
        projectId: project.id,
        title,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate ? new Date(dueDate) : null,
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

  invalidateProjectData(workspaceSlug, projectSlug, "task created");
  return { status: "success", message: "Task added." };
}

export async function setTaskStatus(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  await requireMember(workspaceSlug);
  const next = taskStatusSchema.parse(status);
  // updateMany + the relation filter means a task can only change inside its own project and team.
  await db.task.updateMany({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
    data: { status: next },
  });
  invalidateProjectData(workspaceSlug, projectSlug, "task moved");
}

export async function deleteTask(
  workspaceSlug: string,
  projectSlug: string,
  taskId: string,
): Promise<void> {
  await requireMember(workspaceSlug);
  await db.task.deleteMany({
    where: {
      id: taskId,
      project: { slug: projectSlug, workspace: { slug: workspaceSlug } },
    },
  });
  invalidateProjectData(workspaceSlug, projectSlug, "task deleted");
}
