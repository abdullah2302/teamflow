import "server-only";

import {
  claimNotificationEmailDelivery,
  createDueNotificationRecords,
  createNotificationRecord,
  findNotificationForRetry,
  findPendingEmailNotificationIds,
  findTasksDueInRange,
  findUnblockedTasks,
  getNotificationEmailSentAt,
  getNotificationEmailPayload,
  markNotificationEmailFailed,
  markNotificationEmailSent,
  resetNotificationEmailError,
} from "@/server/data/notifications";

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
  const claimed = await claimNotificationEmailDelivery({
    notificationId,
    claimedAt,
    staleClaimBefore,
  });
  if (!claimed) return "skipped";

  const notification = await getNotificationEmailPayload(notificationId);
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
    await markNotificationEmailFailed(
      notification.id,
      claimedAt,
      "Email delivery failed. Check SMTP configuration.",
    );
    return "failed";
  }

  await markNotificationEmailSent(notification.id, claimedAt, new Date());
  return "sent";
}

async function createNotification(input: NotificationInput): Promise<void> {
  try {
    const notification = await createNotificationRecord(input);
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
    const tasks = await findUnblockedTasks({
      workspaceSlug: input.workspaceSlug,
      projectSlug: input.projectSlug,
      completedTaskIds: input.completedTaskIds,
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
  const tasks = await findTasksDueInRange({
    start,
    end,
    workspaceId: scope.workspaceId,
    memberId: scope.memberId,
    workspaceSlug: scope.workspaceSlug,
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

  const created = await createDueNotificationRecords(records);
  const pending = await findPendingEmailNotificationIds(
    records.flatMap((record) => (record.dedupeKey ? [record.dedupeKey] : [])),
  );
  const results: EmailDeliveryResult[] = [];
  for (let index = 0; index < pending.length; index += 10) {
    const batch = pending.slice(index, index + 10);
    results.push(...(await Promise.all(batch.map(({ id }) => deliverNotification(id)))));
  }

  return {
    tasksMatched: tasks.length,
    notificationsCreated: created,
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
  const notification = await findNotificationForRetry({
    notificationId,
    memberId,
    workspaceId,
  });
  if (!notification || notification.emailSentAt) return false;

  await resetNotificationEmailError(notification.id);
  await deliverNotification(notification.id);

  return Boolean(await getNotificationEmailSentAt(notification.id));
}
