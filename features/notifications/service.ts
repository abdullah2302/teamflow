import "server-only";

import { db } from "@/lib/db";

import { sendNotificationEmail } from "./email";

interface NotificationInput {
  workspaceId: string;
  memberId: string;
  type: "TASK_ASSIGNED" | "DEPENDENCY_UNBLOCKED" | "DUE_SOON";
  title: string;
  message: string;
  href: string;
  dedupeKey?: string;
}

async function deliverNotification(notificationId: string): Promise<void> {
  const notification = await db.notification.findUnique({
    where: { id: notificationId },
    select: {
      id: true,
      title: true,
      message: true,
      href: true,
      emailSentAt: true,
      emailError: true,
      member: { select: { email: true } },
    },
  });
  if (!notification || notification.emailSentAt || notification.emailError) return;

  try {
    await sendNotificationEmail({
      to: notification.member.email,
      title: notification.title,
      message: notification.message,
      href: notification.href,
    });
  } catch (error) {
    console.error("[notification-email]", error);
    await db.notification.update({
      where: { id: notification.id },
      data: { emailError: "Email delivery failed. Check SMTP configuration." },
    });
    return;
  }

  await db.notification.update({
    where: { id: notification.id },
    data: { emailSentAt: new Date(), emailError: null },
  });
}

async function createNotification(input: NotificationInput): Promise<void> {
  try {
    const notification = await db.notification.create({
      data: input,
      select: { id: true },
    });
    await deliverNotification(notification.id);
  } catch (error) {
    console.error("[createNotification]", error);
  }
}

export async function notifyTaskAssigned(input: {
  workspaceId: string;
  memberId: string;
  taskTitle: string;
  workspaceSlug: string;
  projectSlug: string;
}): Promise<void> {
  await createNotification({
    workspaceId: input.workspaceId,
    memberId: input.memberId,
    type: "TASK_ASSIGNED",
    title: "You were assigned a task",
    message: `You were assigned “${input.taskTitle}”.`,
    href: `/app/${input.workspaceSlug}/projects/${input.projectSlug}`,
  });
}

export async function notifyUnblockedTasks(input: {
  workspaceId: string;
  workspaceSlug: string;
  projectSlug: string;
  completedTaskIds: string[];
}): Promise<void> {
  if (input.completedTaskIds.length === 0) return;

  try {
    const tasks = await db.task.findMany({
      where: {
        project: {
          slug: input.projectSlug,
          workspace: { slug: input.workspaceSlug },
        },
        status: { not: "DONE" },
        assigneeId: { not: null },
        dependencies: {
          some: { dependsOnId: { in: input.completedTaskIds } },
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

    await Promise.all(
      tasks.flatMap((task) => {
        if (
          !task.assigneeId ||
          task.dependencies.length === 0 ||
          !task.dependencies.every(({ dependsOn }) => dependsOn.status === "DONE")
        )
          return [];
        return [
          createNotification({
            workspaceId: input.workspaceId,
            memberId: task.assigneeId,
            type: "DEPENDENCY_UNBLOCKED",
            title: "A task is unblocked",
            message: `All dependencies for “${task.title}” are complete.`,
            href: `/app/${input.workspaceSlug}/projects/${input.projectSlug}`,
          }),
        ];
      }),
    );
  } catch (error) {
    console.error("[notifyUnblockedTasks]", error);
  }
}

export async function ensureDueSoonNotifications(input: {
  workspaceId: string;
  memberId: string;
  workspaceSlug: string;
}): Promise<void> {
  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const endOfTomorrow = new Date(startOfToday);
  endOfTomorrow.setUTCDate(endOfTomorrow.getUTCDate() + 2);

  try {
    const tasks = await db.task.findMany({
      where: {
        assigneeId: input.memberId,
        status: { not: "DONE" },
        dueDate: { gte: startOfToday, lt: endOfTomorrow },
        project: { workspace: { slug: input.workspaceSlug } },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        project: { select: { slug: true } },
      },
    });
    if (tasks.length === 0) return;

    const records = tasks.flatMap((task) => {
      if (!task.dueDate) return [];
      const dueDate = task.dueDate.toISOString().slice(0, 10);
      return [
        {
          workspaceId: input.workspaceId,
          memberId: input.memberId,
          type: "DUE_SOON" as const,
          title: "A task is due soon",
          message: `“${task.title}” is due on ${dueDate}.`,
          href: `/app/${input.workspaceSlug}/projects/${task.project.slug}`,
          dedupeKey: `due:${task.id}:${dueDate}`,
        },
      ];
    });
    if (records.length === 0) return;

    await db.notification.createMany({ data: records, skipDuplicates: true });
    const pending = await db.notification.findMany({
      where: {
        dedupeKey: { in: records.map((record) => record.dedupeKey) },
        emailSentAt: null,
        emailError: null,
      },
      select: { id: true },
    });
    await Promise.all(pending.map(({ id }) => deliverNotification(id)));
  } catch (error) {
    console.error("[ensureDueSoonNotifications]", error);
  }
}

export async function retryNotificationEmail(
  notificationId: string,
  memberId: string,
  workspaceId: string,
): Promise<boolean> {
  const notification = await db.notification.findFirst({
    where: { id: notificationId, memberId, workspaceId },
    select: { id: true, emailSentAt: true },
  });
  if (!notification || notification.emailSentAt) return false;

  await db.notification.update({
    where: { id: notification.id },
    data: { emailError: null },
  });
  await deliverNotification(notification.id);

  const after = await db.notification.findUnique({
    where: { id: notification.id },
    select: { emailSentAt: true },
  });
  return Boolean(after?.emailSentAt);
}
