import "server-only";

import { db } from "@/lib/db";

import { getUtcTomorrowRange } from "./due-date";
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

type EmailDeliveryResult = "sent" | "failed" | "skipped";

async function deliverNotification(notificationId: string): Promise<EmailDeliveryResult> {
  const claimedAt = new Date();
  const staleClaimBefore = new Date(claimedAt.getTime() - 10 * 60 * 1000);
  const claim = await db.notification.updateMany({
    where: {
      id: notificationId,
      emailSentAt: null,
      emailError: null,
      OR: [{ emailSendingAt: null }, { emailSendingAt: { lt: staleClaimBefore } }],
    },
    data: { emailSendingAt: claimedAt },
  });
  if (claim.count !== 1) return "skipped";

  const notification = await db.notification.findUnique({
    where: { id: notificationId },
    select: {
      id: true,
      title: true,
      message: true,
      href: true,
      member: { select: { email: true } },
    },
  });
  if (!notification) return "skipped";

  try {
    await sendNotificationEmail({
      to: notification.member.email,
      title: notification.title,
      message: notification.message,
      href: notification.href,
    });
  } catch (error) {
    console.error("[notification-email]", error);
    await db.notification.updateMany({
      where: { id: notification.id, emailSendingAt: claimedAt },
      data: {
        emailSendingAt: null,
        emailError: "Email delivery failed. Check SMTP configuration.",
      },
    });
    return "failed";
  }

  await db.notification.updateMany({
    where: { id: notification.id, emailSendingAt: claimedAt },
    data: { emailSentAt: new Date(), emailSendingAt: null, emailError: null },
  });
  return "sent";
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

interface DueReminderScope {
  workspaceId?: string;
  memberId?: string;
  workspaceSlug?: string;
}

export async function sendDueTomorrowNotifications(
  scope: DueReminderScope = {},
): Promise<{
  tasksMatched: number;
  notificationsCreated: number;
  emailsSent: number;
  emailFailures: number;
}> {
  const { start, end } = getUtcTomorrowRange(new Date());
  const tasks = await db.task.findMany({
    where: {
      assigneeId: scope.memberId ?? { not: null },
      status: { not: "DONE" },
      dueDate: { gte: start, lt: end },
      project: {
        ...(scope.workspaceId ? { workspaceId: scope.workspaceId } : {}),
        ...(scope.workspaceSlug ? { workspace: { slug: scope.workspaceSlug } } : {}),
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

  const records = tasks.flatMap((task) => {
    if (!task.assigneeId || !task.dueDate) return [];
    const dueDate = task.dueDate.toISOString().slice(0, 10);
    return [
      {
        workspaceId: task.project.workspaceId,
        memberId: task.assigneeId,
        type: "DUE_SOON" as const,
        title: "Task due tomorrow",
        message: `“${task.title}” is due tomorrow, ${dueDate}.`,
        href: `/app/${task.project.workspace.slug}/projects/${task.project.slug}`,
        dedupeKey: `due:${task.id}:${dueDate}`,
      },
    ];
  });
  if (records.length === 0)
    return {
      tasksMatched: tasks.length,
      notificationsCreated: 0,
      emailsSent: 0,
      emailFailures: 0,
    };

  const created = await db.notification.createMany({
    data: records,
    skipDuplicates: true,
  });
  const pending = await db.notification.findMany({
    where: {
      dedupeKey: { in: records.map((record) => record.dedupeKey) },
      emailSentAt: null,
      emailError: null,
    },
    select: { id: true },
  });
  const results: EmailDeliveryResult[] = [];
  for (let index = 0; index < pending.length; index += 10) {
    const batch = pending.slice(index, index + 10);
    results.push(...(await Promise.all(batch.map(({ id }) => deliverNotification(id)))));
  }

  return {
    tasksMatched: tasks.length,
    notificationsCreated: created.count,
    emailsSent: results.filter((result) => result === "sent").length,
    emailFailures: results.filter((result) => result === "failed").length,
  };
}

export async function ensureDueTomorrowNotifications(input: {
  workspaceId: string;
  memberId: string;
  workspaceSlug: string;
}): Promise<void> {
  try {
    await sendDueTomorrowNotifications(input);
  } catch (error) {
    console.error("[ensureDueTomorrowNotifications]", error);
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
