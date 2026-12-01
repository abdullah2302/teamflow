import { StatCard } from "@/features/overview/components/StatCard";

import type { ProjectStatsData } from "../types";

export async function ProjectStatsPanel({
  promise,
}: {
  promise: Promise<ProjectStatsData>;
}) {
  const stats = await promise;
  const max = Math.max(1, ...stats.workload.map((w) => w.tasks));

  return (
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
      <dl className="grid gap-5 sm:grid-cols-3">
        <StatCard
          tone="lime"
          label="Tasks"
          value={stats.total}
          hint={`${stats.done} done`}
        />
        <StatCard
          tone="brand"
          label="In progress"
          value={stats.inProgress}
          hint="Being worked on"
        />
        <StatCard
          tone="white"
          label="Overdue"
          value={stats.overdue}
          hint="Past their due date"
        />
      </dl>

      <section className="sticker p-5">
        <h3 className="font-display text-lg font-extrabold">Workload</h3>
        <ul className="mt-4 space-y-3">
          {stats.workload.map((w) => (
            <li key={w.name}>
              <div className="flex justify-between text-sm font-semibold">
                <span>{w.name}</span>
                <span className="text-ink-soft">{w.tasks}</span>
              </div>
              <div className="border-edge bg-paper mt-1 h-2.5 overflow-hidden rounded-full border-2">
                <div
                  className="bg-brand h-full"
                  style={{ width: `${(w.tasks / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
          {stats.workload.length === 0 && (
            <li className="text-ink-soft text-sm">No assigned tasks.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
