import "server-only";

import { countUnreadNotifications, listNotifications } from "@/server/data/notifications";

export interface NotificationItem {
  id: string;
  type: "TASK_ASSIGNED" | "DEPENDENCY_UNBLOCKED" | "DUE_SOON";
  title: string;
  message: string;
  href: string;
  createdAt: string;
  read: boolean;
  emailSent: boolean;
  emailError: string | null;
}

export async function getUnreadNotificationCount(
  workspaceId: string,
  memberId: string,
): Promise<number> {
  return countUnreadNotifications(workspaceId, memberId);
}

export async function getNotifications(
  workspaceId: string,
  memberId: string,
): Promise<NotificationItem[]> {
  const rows = await listNotifications(workspaceId, memberId);

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    href: row.href,
    createdAt: row.createdAt.toISOString(),
    read: Boolean(row.readAt),
    emailSent: Boolean(row.emailSentAt),
    emailError: row.emailError,
  }));
}
