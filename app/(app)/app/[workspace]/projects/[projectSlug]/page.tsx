import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { deleteProject } from "@/features/projects/actions";
import { AddTaskForm } from "@/features/projects/components/AddTaskForm";
import { ProjectActivityPanel } from "@/features/projects/components/ProjectActivityPanel";
import { ProjectAssistantTools } from "@/features/projects/components/ProjectAssistantTools";
import { ProjectStatsPanel } from "@/features/projects/components/ProjectStatsPanel";
import { StatsSkeleton } from "@/features/projects/components/StatsSkeleton";
import { TaskBoard } from "@/features/projects/components/TaskBoard";
import {
  getProject,
  getProjectStats,
  getProjectTasks,
} from "@/features/projects/queries";
import { progressOf, projectStatusLabel } from "@/features/projects/types";
import { getMembers } from "@/features/workspaces/data";
import { createQueryLog } from "@/lib/timing";
import { requireMember } from "@/lib/auth";

interface PageProps {
  params: Promise<{ workspace: string; projectSlug: string }>;
}

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps) {
  const { workspace, projectSlug } = await params;
  await requireMember(workspace);

  // Demo: this slug always fails so you can see the route-level error boundary.
  if (projectSlug === "crash") {
    throw new Error("The project service did not respond.");
  }

  const log = createQueryLog(`project ${workspace}/${projectSlug}`);

  // 1) slow widget: started now, streamed later
  const statsPromise = log.run("stats widget (streamed)", () =>
    getProjectStats(workspace, projectSlug),
  );
  statsPromise.catch(() => undefined);

  // 2) the blocking queries run in parallel
  const [project, tasks, members] = await Promise.all([
    log.run("project", () => getProject(workspace, projectSlug)),
    log.run("tasks + assignees", () => getProjectTasks(workspace, projectSlug)),
    log.run("team members", () => getMembers(workspace)),
  ]);
  log.summary("blocking queries");

  if (!project) notFound();

  const progress = progressOf(
    tasks.filter((t) => t.status === "DONE").length,
    tasks.length,
  );

  const facts = [
    { l: "Status", v: projectStatusLabel[project.status] },
    { l: "Owner", v: project.owner },
    { l: "Due date", v: project.due ?? "Not set" },
  ];

  return (
    <div>
      <Link
        href={`/app/${workspace}/projects`}
        className="text-brand text-sm font-bold hover:underline"
      >
        ← Back to projects
      </Link>
      <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
        <span className="marker">{project.name}</span>
      </h1>
      {project.description && (
        <p className="text-ink-soft mt-3 max-w-2xl">{project.description}</p>
      )}
      {project.isPublic && (
        <Link
          href={`/p/${workspace}/${project.slug}`}
          className="border-edge hover:bg-lime hover:text-ink mt-4 inline-block rounded-full border-2 px-4 py-1.5 text-sm font-bold"
        >
          View public page →
        </Link>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="sticker p-6">
          <div className="flex items-end justify-between">
            <p className="font-display text-6xl leading-none font-extrabold">
              {progress}%
            </p>
            <p className="text-ink-soft text-sm font-semibold">complete</p>
          </div>
          <div className="border-edge bg-paper mt-5 h-5 overflow-hidden rounded-full border-2">
            <div className="bg-brand h-full" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <dl className="sticker divide-line divide-y-2">
          {facts.map((f) => (
            <div key={f.l} className="flex justify-between gap-4 px-5 py-4">
              <dt className="text-ink-soft">{f.l}</dt>
              <dd className="font-bold">{f.v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-8">
        <Suspense fallback={<StatsSkeleton count={3} label="Loading project stats" />}>
          <ProjectStatsPanel promise={statsPromise} />
        </Suspense>
      </div>

      <h2 className="font-display mt-10 text-2xl font-extrabold">Tasks</h2>
      <div className="mt-4">
        <AddTaskForm
          workspace={workspace}
          projectSlug={project.slug}
          members={members.map((m) => ({ id: m.id, name: m.name }))}
          tasks={tasks}
        />
      </div>
      <div className="mt-6">
        <TaskBoard
          tasks={tasks}
          workspace={workspace}
          projectSlug={project.slug}
          members={members.map((m) => ({ id: m.id, name: m.name }))}
        />
      </div>

      <ProjectAssistantTools
        workspace={workspace}
        projectSlug={project.slug}
        project={project}
        tasks={tasks}
        members={members}
        asOfDate={new Date().toISOString().slice(0, 10)}
      />

      <h2 className="font-display mt-10 text-2xl font-extrabold">Recent changes</h2>
      <div className="mt-4">
        <Suspense fallback={<StatsSkeleton count={2} label="Loading activity log" />}>
          <ProjectActivityPanel workspace={workspace} />
        </Suspense>
      </div>

      <details className="border-edge mt-12 max-w-xl rounded-2xl border-2 border-dashed p-5">
        <summary className="font-display cursor-pointer text-lg font-bold">
          Danger zone
        </summary>
        <p className="text-ink-soft mt-2 text-sm">
          Deleting this project also deletes all of its tasks. This cannot be undone.
        </p>
        <form action={deleteProject.bind(null, workspace, project.slug)} className="mt-4">
          <button
            type="submit"
            className="rounded-full border-2 border-red-500 px-5 py-2 text-sm font-bold text-red-500 hover:bg-red-500 hover:text-white"
          >
            Yes, delete this project
          </button>
        </form>
      </details>
    </div>
  );
}
