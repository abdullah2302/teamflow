import type { Activity } from "@/features/workspaces/data";

export function WorkspaceAuditLog({ events }: { events: Activity[] }) {
  return (
    <section className="sticker mt-8 p-5">
      <h2 className="font-display text-xl font-extrabold">Workspace audit history</h2>
      {events.length > 0 ? (
        <ol className="divide-line mt-4 divide-y-2">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"
            >
              <p className="text-sm">
                <span className="font-bold">{event.actor}</span> {event.action}{" "}
                <span className="font-semibold">{event.target}</span>
              </p>
              <time className="text-ink-soft text-xs">{event.time}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink-soft mt-3 text-sm">No workspace changes recorded yet.</p>
      )}
    </section>
  );
}
