import "server-only";

import { revalidatePath } from "next/cache";

import { cacheTags, invalidateTags } from "@/lib/cache";

// What each kind of change must refresh. Nothing else is touched.

/** A task was created, moved or deleted, or one project was edited or deleted. */
export function invalidateProjectData(ws: string, project: string, reason: string): void {
  invalidateTags(
    [
      cacheTags.project(ws, project), // that project's detail, tasks and stats
      cacheTags.projects(ws), // list progress, list stats, member counts
      cacheTags.activity(ws), // recent activity feed
    ],
    reason,
  );
  revalidatePath(`/p/${ws}/${project}`); // pre-rendered public copy
}

/** A project was created or deleted: the list changes, other projects do not. */
export function invalidateProjectList(ws: string, reason: string): void {
  invalidateTags([cacheTags.projects(ws)], reason);
  revalidatePath("/p");
}

export function invalidateWorkspaceLabels(ws: string, reason: string): void {
  invalidateTags([cacheTags.workspace(ws)], reason);
  revalidatePath(`/app/${ws}/tasks`);
}

export function invalidateProjectCollaboration(
  ws: string,
  project: string,
  reason: string,
): void {
  invalidateTags(
    [
      cacheTags.projectDecisions(ws, project),
      cacheTags.projectPulses(ws, project),
      cacheTags.activity(ws),
    ],
    reason,
  );
  revalidatePath(`/app/${ws}/projects/${project}`);
  revalidatePath(`/app/${ws}/projects/${project}/activity`);
}

export function invalidateMembers(ws: string, reason: string): void {
  invalidateTags(
    [cacheTags.workspace(ws), cacheTags.members(ws), cacheTags.projects(ws)],
    reason,
  );
  revalidatePath(`/app/${ws}/team`);
}

export function invalidateWorkspace(ws: string, reason: string): void {
  invalidateTags([cacheTags.workspace(ws)], reason);
  revalidatePath(`/app/${ws}`, "layout");
  revalidatePath("/app");
  revalidatePath("/p");
  revalidatePath(`/p/${ws}/[project]`, "page");
}
