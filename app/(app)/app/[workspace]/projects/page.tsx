import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { faPlus } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { ProjectCard } from "@/features/projects/components/ProjectCard";
import { StatsSkeleton } from "@/features/projects/components/StatsSkeleton";
import { WorkspaceStatsStrip } from "@/features/projects/components/WorkspaceStatsStrip";
import { getProjects, getWorkspaceStats } from "@/features/projects/queries";
import { createQueryLog } from "@/lib/timing";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  await requireMember(workspace);
  const log = createQueryLog(`projects ${workspace}`);

  // Start the slow widget FIRST and do not await it: it streams in behind <Suspense>
  // while the projects query below runs at the same time.
  const statsPromise = log.run("stats widget (streamed)", () =>
    getWorkspaceStats(workspace),
  );
  statsPromise.catch(() => undefined); // errors still surface where the promise is awaited

  const projects = await log.run("projects + task counts", () => getProjects(workspace));
  log.summary("blocking queries");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand text-xs font-bold tracking-widest uppercase">
            Workspace
          </p>
          <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Projects
          </h1>
          <p className="text-ink-soft mt-3">Every project in this workspace.</p>
        </div>
        <Link
          href={`/app/${workspace}/projects/new`}
          className="btn-brand inline-flex items-center gap-2"
        >
          <Icon icon={faPlus} className="size-3.5" />
          New project
        </Link>
      </div>

      <div className="mt-8">
        <Suspense fallback={<StatsSkeleton />}>
          <WorkspaceStatsStrip promise={statsPromise} />
        </Suspense>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => (
          <ProjectCard key={p.id} workspace={workspace} project={p} />
        ))}
      </div>

      {projects.length === 0 && (
        <div className="sticker mt-8 max-w-xl p-8 text-center">
          <h2 className="font-display text-2xl font-extrabold">No projects yet</h2>
          <p className="text-ink-soft mt-2">
            Create your first project to start adding tasks.
          </p>
          <Link href={`/app/${workspace}/projects/new`} className="btn-brand mt-5">
            Create a project
          </Link>
        </div>
      )}

      <p className="text-ink-soft mt-10 text-sm">
        Testing error handling?{" "}
        <Link
          href={`/app/${workspace}/projects/crash`}
          className="text-brand font-bold underline"
        >
          Open a project that fails
        </Link>
        {" · "}
        <Link
          href={`/app/${workspace}/projects/fail-move`}
          className="text-brand font-bold underline"
        >
          Open a board where moves fail (optimistic rollback + toast)
        </Link>
      </p>
    </div>
  );
}
