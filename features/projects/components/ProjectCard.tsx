import Link from "next/link";

import { cn } from "@/lib/cn";

import { projectStatusLabel, type ProjectStatus, type ProjectSummary } from "../types";

const statusStyle: Record<ProjectStatus, string> = {
  ACTIVE: "bg-lime text-ink",
  PLANNING: "bg-amber text-ink",
  DONE: "bg-surface text-ink-soft",
};

export function ProjectCard({
  workspace,
  project,
}: {
  workspace: string;
  project: ProjectSummary;
}) {
  return (
    <Link
      href={`/app/${workspace}/projects/${project.slug}`}
      className="sticker sticker-hover block p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl leading-tight font-extrabold">
          {project.name}
        </h2>
        <span
          className={cn(
            "border-edge shrink-0 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold",
            statusStyle[project.status],
          )}
        >
          {projectStatusLabel[project.status]}
        </span>
      </div>
      <p className="text-ink-soft mt-1 text-sm">
        Owner: {project.owner} · {project.taskCount} tasks
      </p>
      <div className="border-edge bg-paper mt-5 h-3 overflow-hidden rounded-full border-2">
        <div className="bg-brand h-full" style={{ width: `${project.progress}%` }} />
      </div>
      <p className="text-ink-soft mt-2 text-xs font-medium">
        {project.progress}% complete{project.due ? ` · due ${project.due}` : ""}
        {project.isPublic ? " · public" : ""}
      </p>
    </Link>
  );
}
