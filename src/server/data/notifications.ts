import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { parseDataInput } from "@/server/data/validation";

const id = z.string().trim().min(1).max(191);
const notificationType = z.enum(["TASK_ASSIGNED", "DEPENDENCY_UNBLOCKED", "DUE_SOON"]);
const notificationInputSchema = z.object({
  workspaceId: id,
  memberId: id,
  type: notificationType,
  title: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(500),
  href: z.string().trim().min(1).max(500),
  dedupeKey: z.string().trim().min(1).max(191).optional(),
});

export async function createNotificationRecord(
  input: z.input<typeof notificationInputSchema>,
): Promise<{ id: string }> {
  const data = parseDataInput(notificationInputSchema, input);
  return db.notification.create({
    data,
    select: { id: true },
  });
}

export async function claimNotificationEmailDelivery(input: {
  notificationId: string;
  claimedAt: Date;
  staleClaimBefore: Date;
}): Promise<boolean> {
  const data = parseDataInput(
    z.object({
      notificationId: id,
      claimedAt: z.date(),
      staleClaimBefore: z.date(),
    }),
    input,
  );
  const result = await db.notification.updateMany({
    where: {
      id: data.notificationId,
      emailSentAt: null,
      emailError: null,
      OR: [{ emailSendingAt: null }, { emailSendingAt: { lt: data.staleClaimBefore } }],
    },
    data: { emailSendingAt: data.claimedAt },
  });
  return result.count === 1;
}

export async function getNotificationEmailPayload(notificationId: string) {
  const input = parseDataInput(z.object({ notificationId: id }), { notificationId });
  return db.notification.findUnique({
    where: { id: input.notificationId },
    select: {
      id: true,
      title: true,
      message: true,
      href: true,
      member: { select: { email: true } },
    },
  });
}

export async function markNotificationEmailFailed(
  notificationId: string,
  claimedAt: Date,
  error: string,
): Promise<void> {
  const input = parseDataInput(
    z.object({
      notificationId: id,
      claimedAt: z.date(),
      error: z.string().trim().min(1).max(300),
    }),
    { notificationId, claimedAt, error },
  );
  await db.notification.updateMany({
    where: { id: input.notificationId, emailSendingAt: input.claimedAt },
    data: { emailSendingAt: null, emailError: input.error },
  });
}

export async function markNotificationEmailSent(
  notificationId: string,
  claimedAt: Date,
  sentAt: Date,
): Promise<void> {
  const input = parseDataInput(
    z.object({ notificationId: id, claimedAt: z.date(), sentAt: z.date() }),
    { notificationId, claimedAt, sentAt },
  );
  await db.notification.updateMany({
    where: { id: input.notificationId, emailSendingAt: input.claimedAt },
    data: { emailSentAt: input.sentAt, emailSendingAt: null, emailError: null },
  });
}

export async function findUnblockedTasks(input: {
  workspaceSlug: string;
  projectSlug: string;
  completedTaskIds: string[];
}) {
  const data = parseDataInput(
    z.object({
      workspaceSlug: z.string().trim().min(1).max(80),
      projectSlug: z.string().trim().min(1).max(80),
      completedTaskIds: z.array(id).max(800),
    }),
    input,
  );
  return db.task.findMany({
    where: {
      project: {
        slug: data.projectSlug,
        workspace: { slug: data.workspaceSlug },
      },
      status: { not: "DONE" },
      assigneeId: { not: null },
      dependencies: {
        some: { dependsOnId: { in: data.completedTaskIds } },
      },
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      dependencies: {
        select: { dependsOn: { select: { status: true } } },
      },
    },
  });
}

export async function findTasksDueInRange(input: {
  start: Date;
  end: Date;
  workspaceId?: string;
  memberId?: string;
  workspaceSlug?: string;
}) {
  const data = parseDataInput(
    z.object({
      start: z.date(),
      end: z.date(),
      workspaceId: id.optional(),
      memberId: id.optional(),
      workspaceSlug: z.string().trim().min(1).max(80).optional(),
    }),
    input,
  );
  return db.task.findMany({
    where: {
      assigneeId: data.memberId ?? { not: null },
      status: { not: "DONE" },
      dueDate: { gte: data.start, lt: data.end },
      project: {
        ...(data.workspaceId ? { workspaceId: data.workspaceId } : {}),
        ...(data.workspaceSlug ? { workspace: { slug: data.workspaceSlug } } : {}),
      },
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      dueDate: true,
      project: {
        select: {
          slug: true,
          workspaceId: true,
          workspace: { select: { slug: true } },
        },
      },
    },
  });
}

export async function createDueNotificationRecords(
  records: z.input<typeof notificationInputSchema>[],
): Promise<number> {
  const data = parseDataInput(z.array(notificationInputSchema).max(10_000), records);
  const result = await db.notification.createMany({
    data,
    skipDuplicates: true,
  });
  return result.count;
}

export async function findPendingEmailNotificationIds(
  dedupeKeys: string[],
): Promise<{ id: string }[]> {
  const input = parseDataInput(
    z.object({ dedupeKeys: z.array(z.string().trim().min(1).max(191)).max(10_000) }),
    { dedupeKeys },
  );
  return db.notification.findMany({
    where: {
      dedupeKey: { in: input.dedupeKeys },
      emailSentAt: null,
      emailError: null,
    },
    select: { id: true },
  });
}

export async function findNotificationForRetry(input: {
  notificationId: string;
  memberId: string;
  workspaceId: string;
}): Promise<{ id: string; emailSentAt: Date | null } | null> {
  const data = parseDataInput(
    z.object({ notificationId: id, memberId: id, workspaceId: id }),
    input,
  );
  return db.notification.findFirst({
    where: {
      id: data.notificationId,
      memberId: data.memberId,
      workspaceId: data.workspaceId,
    },
    select: { id: true, emailSentAt: true },
  });
}

export async function resetNotificationEmailError(notificationId: string): Promise<void> {
  const input = parseDataInput(z.object({ notificationId: id }), { notificationId });
  await db.notification.update({
    where: { id: input.notificationId },
    data: { emailError: null },
  });
}

export async function getNotificationEmailSentAt(
  notificationId: string,
): Promise<Date | null | undefined> {
  const input = parseDataInput(z.object({ notificationId: id }), { notificationId });
  const notification = await db.notification.findUnique({
    where: { id: input.notificationId },
    select: { emailSentAt: true },
  });
  return notification?.emailSentAt;
}

export async function countUnreadNotifications(
  workspaceId: string,
  memberId: string,
): Promise<number> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.notification.count({
    where: { workspaceId: input.workspaceId, memberId: input.memberId, readAt: null },
  });
}

export async function listNotifications(workspaceId: string, memberId: string) {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.notification.findMany({
    where: { workspaceId: input.workspaceId, memberId: input.memberId },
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
}

export async function markOneNotificationRead(input: {
  notificationId: string;
  workspaceId: string;
  memberId: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({ notificationId: id, workspaceId: id, memberId: id }),
    input,
  );
  await db.notification.updateMany({
    where: {
      id: data.notificationId,
      workspaceId: data.workspaceId,
      memberId: data.memberId,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(
  workspaceId: string,
  memberId: string,
): Promise<void> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  await db.notification.updateMany({
    where: {
      workspaceId: input.workspaceId,
      memberId: input.memberId,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}
