import Link from "next/link";

import {
  markAllNotificationsRead,
  markNotificationRead,
  retryNotificationEmailAction,
} from "../actions";
import type { NotificationItem } from "../data";

const typeLabel: Record<NotificationItem["type"], string> = {
  TASK_ASSIGNED: "Task assigned",
  DEPENDENCY_UNBLOCKED: "Dependency cleared",
  DUE_SOON: "Due tomorrow",
};

export function NotificationInbox({
  workspace,
  notifications,
  unreadCount,
}: {
  workspace: string;
  notifications: NotificationItem[];
  unreadCount: number;
}) {
  return (
    <section className="sticker max-w-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-soft text-sm">
          {unreadCount} unread · email delivery uses your configured SMTP server.
        </p>
        {unreadCount > 0 && (
          <form action={markAllNotificationsRead.bind(null, workspace)}>
            <button className="border-edge hover:bg-lime rounded-full border-2 px-4 py-2 text-xs font-bold">
              Mark all read
            </button>
          </form>
        )}
      </div>

      {notifications.length === 0 ? (
        <p className="text-ink-soft border-edge mt-6 rounded-xl border-2 border-dashed p-6 text-center">
          You’re all caught up. New task assignments, dependency updates, and due-date
          reminders will appear here.
        </p>
      ) : (
        <ul className="divide-line mt-5 divide-y-2">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`py-5 ${notification.read ? "opacity-70" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-brand text-[11px] font-bold tracking-widest uppercase">
                    {typeLabel[notification.type]}
                    {!notification.read && (
                      <span className="bg-brand ml-2 inline-block size-2 rounded-full" />
                    )}
                  </p>
                  <Link
                    href={notification.href}
                    className="font-display mt-1 inline-block text-lg font-bold hover:underline"
                  >
                    {notification.title}
                  </Link>
                  <p className="text-ink-soft mt-1 text-sm">{notification.message}</p>
                  <time
                    dateTime={notification.createdAt}
                    className="text-ink-soft mt-2 block text-xs"
                  >
                    {new Date(notification.createdAt).toLocaleString()}
                  </time>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!notification.read && (
                    <form
                      action={markNotificationRead.bind(null, workspace, notification.id)}
                    >
                      <button className="border-edge hover:bg-lime rounded-full border-2 px-3 py-1.5 text-xs font-bold">
                        Mark read
                      </button>
                    </form>
                  )}
                  {!notification.emailSent && (
                    <form
                      action={retryNotificationEmailAction.bind(
                        null,
                        workspace,
                        notification.id,
                      )}
                    >
                      <button className="border-edge hover:bg-lime rounded-full border-2 px-3 py-1.5 text-xs font-bold">
                        Retry email
                      </button>
                    </form>
                  )}
                </div>
              </div>
              {notification.emailSent ? (
                <p className="text-ink-soft mt-2 text-xs">Email sent.</p>
              ) : notification.emailError ? (
                <p role="status" className="mt-2 text-xs font-semibold text-red-700">
                  {notification.emailError}
                </p>
              ) : (
                <p className="text-ink-soft mt-2 text-xs">Email delivery is pending.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
