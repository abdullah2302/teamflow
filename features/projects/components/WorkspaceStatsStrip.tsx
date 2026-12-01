import { StatCard } from "@/features/overview/components/StatCard";

import type { WorkspaceStats } from "../types";

// Async Server Component. The promise was started by the page, so this only waits for
// the result. It streams in later while the rest of the page is already visible.
export async function WorkspaceStatsStrip({
  promise,
}: {
  promise: Promise<WorkspaceStats>;
}) {
  const stats = await promise;

  return (
    <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        tone="lime"
        label="Projects"
        value={stats.projects}
        hint={`${stats.activeProjects} active`}
      />
      <StatCard
        tone="brand"
        label="Open tasks"
        value={stats.openTasks}
        hint="Not done yet"
      />
      <StatCard
        tone="white"
        label="Overdue"
        value={stats.overdueTasks}
        hint="Past their due date"
      />
      <StatCard
        tone="ink"
        label="Completion"
        value={`${stats.completionRate}%`}
        hint="Of all tasks"
      />
    </dl>
  );
}
