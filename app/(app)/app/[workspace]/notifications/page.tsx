import type { Metadata } from "next";

import {
  getNotifications,
  getUnreadNotificationCount,
} from "@/features/notifications/data";
import { NotificationInbox } from "@/features/notifications/components/NotificationInbox";
import { ensureDueTomorrowNotifications } from "@/features/notifications/service";
import { requireMember } from "@/lib/auth";

interface PageProps {
  params: Promise<{ workspace: string }>;
}

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ params }: PageProps) {
  const { workspace } = await params;
  const access = await requireMember(workspace);

  await ensureDueTomorrowNotifications({
    workspaceId: access.workspace.id,
    memberId: access.member.id,
    workspaceSlug: workspace,
  });
  const [notifications, unreadCount] = await Promise.all([
    getNotifications(access.workspace.id, access.member.id),
    getUnreadNotificationCount(access.workspace.id, access.member.id),
  ]);

  return (
    <div>
      <p className="text-brand text-xs font-bold tracking-widest uppercase">
        Workspace updates
      </p>
      <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight">
        Notifications
      </h1>
      <p className="text-ink-soft mt-2 mb-6 max-w-2xl text-sm">
        Assignment and unblocked-task alerts are sent when those changes happen. Assigned
        open tasks due tomorrow trigger an in-app reminder and email at 09:00 UTC; opening
        this inbox also checks for reminders as a fallback.
      </p>
      <NotificationInbox
        workspace={workspace}
        notifications={notifications}
        unreadCount={unreadCount}
      />
    </div>
  );
}
