import type { Metadata } from "next";
import Link from "next/link";

import { AddTaskForm } from "@/features/projects/components/AddTaskForm";
import { TaskBoard } from "@/features/projects/components/TaskBoard";
import { WorkspaceLabelManager } from "@/features/projects/components/TaskLabels";
import {
  getProjectTasks,
  getProjects,
  getWorkspaceLabels,
} from "@/features/projects/queries";
import { getMembers } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  await requireMember(workspace);

  const [projects, members, labels] = await Promise.all([
    getProjects(workspace),
    getMembers(workspace),
    getWorkspaceLabels(workspace),
  ]);
  const tasksByProject = await Promise.all(
    projects.map(async (project) => ({
      project,
      tasks: await getProjectTasks(workspace, project.slug),
    })),
  );
  const taskMembers = members.map(({ id, name }) => ({ id, name }));

  return (
    <div>
      <p className="text-brand text-xs font-bold tracking-widest uppercase">Workspace</p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Tasks
      </h1>
      <p className="text-ink-soft mt-3">
        Create and manage tasks across your workspace projects.
      </p>

      <WorkspaceLabelManager workspace={workspace} labels={labels} />

      {tasksByProject.length === 0 ? (
        <div className="sticker mt-8 max-w-xl p-8">
          <h2 className="font-display text-2xl font-extrabold">Start with a project</h2>
          <p className="text-ink-soft mt-2">
            Create a project before adding workspace tasks.
          </p>
          <Link href={`/app/${workspace}/projects/new`} className="btn-brand mt-5">
            Create a project
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {tasksByProject.map(({ project, tasks }) => (
            <section
              key={project.id}
              id={`project-${project.slug}`}
              aria-labelledby={`project-${project.slug}-heading`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2
                  id={`project-${project.slug}-heading`}
                  className="font-display text-2xl font-extrabold"
                >
                  {project.name}
                </h2>
                <Link
                  href={`/app/${workspace}/projects/${project.slug}`}
                  className="text-brand text-sm font-bold hover:underline"
                >
                  View project
                </Link>
              </div>
              <div className="mt-4">
                <AddTaskForm
                  workspace={workspace}
                  projectSlug={project.slug}
                  members={taskMembers}
                  tasks={tasks}
                  labels={labels}
                />
              </div>
              <div className="mt-6">
                <TaskBoard
                  tasks={tasks}
                  workspace={workspace}
                  projectSlug={project.slug}
                  members={taskMembers}
                  labels={labels}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
