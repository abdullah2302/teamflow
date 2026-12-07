"use server";

import { Prisma } from "@/generated/prisma/client";
import { requireMember } from "@/lib/auth";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { logProjectActivity } from "@/server/data/audit";
import {
  createProjectDecisionRecord,
  createProjectPulseRecord,
  deleteProjectDecisionRecord,
  findProjectDecisionForMutation,
  findProjectPulseForMutation,
  findProjectPulseForWeek,
  updateProjectDecisionRecord,
  updateProjectPulseRecord,
} from "@/server/data/project-collaboration";
import { findProjectScope } from "@/server/data/projects";

import { invalidateProjectCollaboration } from "./invalidate";
import { projectDecisionSchema, projectPulseSchema } from "./schemas";
import type { ActionResult } from "./types";
import { getWeekStartIso } from "./weekly-pulse";

const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

export async function createProjectDecision(
  workspaceSlug: string,
  projectSlug: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const parsed = projectDecisionSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const project = await findProjectScope(workspaceSlug, projectSlug);
  if (!project)
    return { status: "error", message: "This project no longer exists.", values };

  try {
    await createProjectDecisionRecord({
      projectId: project.id,
      ...parsed.data,
      authorUserId: access.user.id,
      authorName: access.user.name,
    });
  } catch (error) {
    console.error("[createProjectDecision]", error);
    return {
      status: "error",
      message: "Could not save this decision. Please try again.",
      values,
    };
  }

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "recorded a decision",
    parsed.data.title,
  );
  invalidateProjectCollaboration(workspaceSlug, projectSlug, "project decision recorded");
  return { status: "success", message: "Decision recorded.", values };
}

export async function updateProjectDecision(
  workspaceSlug: string,
  projectSlug: string,
  decisionId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const parsed = projectDecisionSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const decision = await findProjectDecisionForMutation({
    workspace: workspaceSlug,
    project: projectSlug,
    decisionId,
  });
  if (!decision)
    return { status: "error", message: "This decision no longer exists.", values };
  if (!access.canManage && decision.authorUserId !== access.user.id)
    return {
      status: "error",
      message: "Only the author or a workspace admin can edit this decision.",
      values,
    };

  try {
    const updated = await updateProjectDecisionRecord({
      workspace: workspaceSlug,
      project: projectSlug,
      decisionId: decision.id,
      ...parsed.data,
    });
    if (!updated)
      return { status: "error", message: "This decision no longer exists.", values };
  } catch (error) {
    console.error("[updateProjectDecision]", error);
    return {
      status: "error",
      message: "Could not update this decision. Please try again.",
      values,
    };
  }

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "updated a decision",
    parsed.data.title,
  );
  invalidateProjectCollaboration(workspaceSlug, projectSlug, "project decision updated");
  return { status: "success", message: "Decision updated.", values };
}

export async function deleteProjectDecision(
  workspaceSlug: string,
  projectSlug: string,
  decisionId: string,
): Promise<ActionResult> {
  const access = await requireMember(workspaceSlug);
  const decision = await findProjectDecisionForMutation({
    workspace: workspaceSlug,
    project: projectSlug,
    decisionId,
  });
  if (!decision) return fail("This decision no longer exists.");
  if (!access.canManage && decision.authorUserId !== access.user.id)
    return fail("Only the author or a workspace admin can delete this decision.");

  try {
    const deleted = await deleteProjectDecisionRecord({
      workspace: workspaceSlug,
      project: projectSlug,
      decisionId: decision.id,
    });
    if (!deleted) return fail("This decision no longer exists.");
  } catch (error) {
    console.error("[deleteProjectDecision]", error);
    return fail("Could not delete this decision. Please try again.");
  }

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "deleted a decision",
    decision.title,
  );
  invalidateProjectCollaboration(workspaceSlug, projectSlug, "project decision deleted");
  return ok;
}

export async function saveWeeklyProjectPulse(
  workspaceSlug: string,
  projectSlug: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const parsed = projectPulseSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const project = await findProjectScope(workspaceSlug, projectSlug);
  if (!project)
    return { status: "error", message: "This project no longer exists.", values };

  const weekStart = getWeekStartIso(new Date());
  const currentPulse = await findProjectPulseForWeek({
    workspace: workspaceSlug,
    project: projectSlug,
    weekStart,
  });
  if (currentPulse && !access.canManage && currentPulse.authorUserId !== access.user.id)
    return {
      status: "error",
      message: "This week's update was posted by another member.",
      values,
    };

  try {
    if (currentPulse) {
      const updated = await updateProjectPulseRecord({
        workspace: workspaceSlug,
        project: projectSlug,
        pulseId: currentPulse.id,
        ...parsed.data,
      });
      if (!updated)
        return {
          status: "error",
          message: "This weekly update no longer exists.",
          values,
        };
    } else {
      await createProjectPulseRecord({
        projectId: project.id,
        weekStart,
        ...parsed.data,
        authorUserId: access.user.id,
        authorName: access.user.name,
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return {
        status: "error",
        message: "A weekly update was just posted. Refresh the page and edit it instead.",
        values,
      };
    console.error("[saveWeeklyProjectPulse]", error);
    return {
      status: "error",
      message: "Could not save this week's update. Please try again.",
      values,
    };
  }

  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    currentPulse ? "updated weekly project pulse" : "posted weekly project pulse",
    `Week of ${weekStart}`,
  );
  invalidateProjectCollaboration(
    workspaceSlug,
    projectSlug,
    currentPulse ? "weekly project pulse updated" : "weekly project pulse posted",
  );
  return {
    status: "success",
    message: currentPulse ? "Weekly update saved." : "Weekly update posted.",
    values,
  };
}

export async function updateProjectPulse(
  workspaceSlug: string,
  projectSlug: string,
  pulseId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  const parsed = projectPulseSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const pulse = await findProjectPulseForMutation({
    workspace: workspaceSlug,
    project: projectSlug,
    pulseId,
  });
  if (!pulse)
    return { status: "error", message: "This weekly update no longer exists.", values };
  if (!access.canManage && pulse.authorUserId !== access.user.id)
    return {
      status: "error",
      message: "Only the author or a workspace admin can edit this update.",
      values,
    };

  try {
    const updated = await updateProjectPulseRecord({
      workspace: workspaceSlug,
      project: projectSlug,
      pulseId: pulse.id,
      ...parsed.data,
    });
    if (!updated)
      return { status: "error", message: "This weekly update no longer exists.", values };
  } catch (error) {
    console.error("[updateProjectPulse]", error);
    return {
      status: "error",
      message: "Could not update this weekly pulse. Please try again.",
      values,
    };
  }

  const weekStart = pulse.weekStart.toISOString().slice(0, 10);
  await logProjectActivity(
    workspaceSlug,
    projectSlug,
    access.user.name,
    "updated weekly project pulse",
    `Week of ${weekStart}`,
  );
  invalidateProjectCollaboration(
    workspaceSlug,
    projectSlug,
    "weekly project pulse updated",
  );
  return { status: "success", message: "Weekly update saved.", values };
}
