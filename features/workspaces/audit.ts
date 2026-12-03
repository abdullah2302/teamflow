import "server-only";

import { db } from "@/lib/db";

export const WORKSPACE_AUDIT_SCOPE = "__workspace__";

export async function logWorkspaceActivity(
  workspace: string,
  actor: string,
  action: string,
  target: string,
): Promise<void> {
  try {
    await db.activityLog.create({
      data: {
        workspace,
        project: WORKSPACE_AUDIT_SCOPE,
        actor,
        action,
        target,
      },
    });
  } catch (error) {
    console.error("[logWorkspaceActivity]", error);
  }
}
