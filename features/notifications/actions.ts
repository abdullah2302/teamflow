"use server";

import { revalidatePath } from "next/cache";

import { requireMember } from "@/lib/auth";
import {
  markAllNotificationsRead as markAllNotificationsReadRecord,
  markOneNotificationRead,
} from "@/server/data/notifications";

import { retryNotificationEmail } from "./service";

export async function markNotificationRead(
  workspaceSlug: string,
  notificationId: string,
): Promise<void> {
  const access = await requireMember(workspaceSlug);
  await markOneNotificationRead({
    notificationId,
    workspaceId: access.workspace.id,
    memberId: access.member.id,
  });
  revalidatePath(`/app/${workspaceSlug}`, "layout");
}

export async function markAllNotificationsRead(workspaceSlug: string): Promise<void> {
  const access = await requireMember(workspaceSlug);
  await markAllNotificationsReadRecord(access.workspace.id, access.member.id);
  revalidatePath(`/app/${workspaceSlug}`, "layout");
  revalidatePath(`/app/${workspaceSlug}/notifications`);
}

export async function retryNotificationEmailAction(
  workspaceSlug: string,
  notificationId: string,
): Promise<void> {
  const access = await requireMember(workspaceSlug);
  await retryNotificationEmail(notificationId, access.member.id, access.workspace.id);
  revalidatePath(`/app/${workspaceSlug}/notifications`);
}
