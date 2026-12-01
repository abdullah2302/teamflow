import type { Metadata } from "next";
import Link from "next/link";

import { ActivityList } from "@/features/overview/components/ActivityList";
import { CollapsiblePanel } from "@/features/overview/components/CollapsiblePanel";
import { ProjectProgress } from "@/features/overview/components/ProjectProgress";
import { StatCard } from "@/features/overview/components/StatCard";
import { getProjects } from "@/features/projects/queries";
import { getActivity, summarizeProjects } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";
import { createQueryLog } from "@/lib/timing";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace: slug } = await params;
  const { workspace } = await requireMember(slug);
  const log = createQueryLog(`overview ${slug}`);

  // Independent reads, started together. requireMember() is memoized with the layout.
  const [projects, activity] = await Promise.all([
    log.run("projects + task counts", () => getProjects(slug)),
    log.run("recent activity", () => getActivity(slug)),
  ]);
  log.summary("blocking queries");

  const stats = summarizeProjects(projects);

  return (
    <div>
      <p className="text-brand text-xs font-bold tracking-widest uppercase">Overview</p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        <span className="marker">{workspace.name}</span>
      </h1>
      <p className="text-ink-soft mt-3">Here is where your team stands today.</p>

      {projects.length === 0 && (
        <div className="sticker mt-8 max-w-xl p-8">
          <h2 className="font-display text-2xl font-extrabold">Start with a project</h2>
          <p className="text-ink-soft mt-2">
            This team has no projects yet. Create one, then add tasks and assign them.
          </p>
          <Link href={`/app/${slug}/projects/new`} className="btn-brand mt-5">
            Create a project
          </Link>
        </div>
      )}

      <dl className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="lime"
          label="Projects"
          value={stats.projects}
          hint="In this workspace"
        />
        <StatCard
          tone="brand"
          label="Active now"
          value={stats.active}
          hint="Currently in progress"
        />
        <StatCard
          tone="white"
          label="Avg progress"
          value={`${stats.avgProgress}%`}
          hint="Across all projects"
        />
        <StatCard
          tone="ink"
          label="Due in 30 days"
          value={stats.dueSoon}
          hint="Not yet completed"
        />
      </dl>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <CollapsiblePanel title="Recent activity">
          <ActivityList items={activity} />
        </CollapsiblePanel>
        <ProjectProgress workspace={slug} projects={projects} />
      </div>
    </div>
  );
}
