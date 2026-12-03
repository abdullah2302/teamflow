"use server";

import { revalidatePath } from "next/cache";

import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

import { retryNotificationEmail } from "./service";

export async function markNotificationRead(
  workspaceSlug: string,
  notificationId: string,
): Promise<void> {
  const access = await requireMember(workspaceSlug);
  await db.notification.updateMany({
    where: {
      id: notificationId,
      workspaceId: access.workspace.id,
      memberId: access.member.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  revalidatePath(`/app/${workspaceSlug}`, "layout");
}

export async function markAllNotificationsRead(workspaceSlug: string): Promise<void> {
  const access = await requireMember(workspaceSlug);
  await db.notification.updateMany({
    where: {
      workspaceId: access.workspace.id,
      memberId: access.member.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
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
