"use server";

import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";

import {
  getProject,
  getProjects,
  getProjectStats,
  getProjectTasks,
  getWorkspaceStats,
} from "@/features/projects/queries";
import { getActivity, getMembers } from "@/features/workspaces/data";
import { requireMember, requireUser } from "@/lib/auth";
import { cacheDebugEnabled, cacheTags, invalidateTags } from "@/lib/cache";

const DEBUG_PATH = "/app/debug/cache";

async function guard() {
  await requireUser();
  if (!cacheDebugEnabled()) notFound();
}

/** Runs every cached query of one team so the table has something to show. */
export async function warmCaches(formData: FormData): Promise<void> {
  await guard();
  const slug = String(formData.get("workspace") ?? "");
  await requireMember(slug);

  const projects = await getProjects(slug);
  await Promise.all([
    getWorkspaceStats(slug),
    getMembers(slug),
    getActivity(slug),
    ...projects.flatMap((p) => [
      getProject(slug, p.slug),
      getProjectTasks(slug, p.slug),
      getProjectStats(slug, p.slug),
    ]),
  ]);
  revalidatePath(DEBUG_PATH);
}

const WORKSPACE_TAG_KINDS = new Set(["ws", "projects", "project", "members", "activity"]);

/** Invalidate one tag by hand. The caller must be a member of the team the tag belongs to. */
export async function invalidateTag(formData: FormData): Promise<void> {
  await guard();
  const tag = String(formData.get("tag") ?? "");
  const [kind, slug] = tag.split(":");

  if (tag === cacheTags.debugClock) {
    // allowed for any signed-in user: it only holds a timestamp
  } else if (kind && slug && WORKSPACE_TAG_KINDS.has(kind)) {
    await requireMember(slug); // otherwise anyone could flush other teams' caches
  } else {
    throw new Error("Unknown cache tag.");
  }

  invalidateTags([tag], "manual (debug page)");
  revalidatePath(DEBUG_PATH);
}
