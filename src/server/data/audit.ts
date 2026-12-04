import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { parseDataInput } from "@/server/data/validation";

export const WORKSPACE_AUDIT_SCOPE = "__workspace__";

const activityInputSchema = z.object({
  workspace: z.string().trim().min(1).max(80),
  project: z.string().trim().min(1).max(80),
  actor: z.string().trim().min(1).max(120),
  action: z.string().trim().min(1).max(160),
  target: z.string().trim().min(1).max(400),
  taskId: z.string().trim().min(1).max(191).optional(),
});

export async function logWorkspaceActivity(
  workspace: string,
  actor: string,
  action: string,
  target: string,
): Promise<void> {
  const input = parseDataInput(activityInputSchema, {
    workspace,
    project: WORKSPACE_AUDIT_SCOPE,
    actor,
    action,
    target,
  });
  try {
    await db.activityLog.create({ data: input });
  } catch (error) {
    console.error("[logWorkspaceActivity]", error);
  }
}

export async function logProjectActivity(
  workspace: string,
  project: string,
  actor: string,
  action: string,
  target: string,
  taskId?: string,
): Promise<void> {
  const input = parseDataInput(activityInputSchema, {
    workspace,
    project,
    actor,
    action,
    target,
    ...(taskId ? { taskId } : {}),
  });
  try {
    await db.activityLog.create({ data: input });
  } catch (error) {
    console.error("[logProjectActivity]", error);
  }
}
