import "server-only";

import { db } from "@/lib/db";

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
  return db.notification.count({
    where: { workspaceId, memberId, readAt: null },
  });
}

export async function getNotifications(
  workspaceId: string,
  memberId: string,
): Promise<NotificationItem[]> {
  const rows = await db.notification.findMany({
    where: { workspaceId, memberId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      type: true,
      title: true,
      message: true,
      href: true,
      createdAt: true,
      readAt: true,
      emailSentAt: true,
      emailError: true,
    },
  });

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
