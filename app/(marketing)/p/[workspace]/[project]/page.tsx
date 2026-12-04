import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { getPublicProject, listPublicProjectParams } from "@/features/projects/queries";
import { projectStatusLabel, taskStatusLabel } from "@/features/projects/types";
import { cn } from "@/lib/cn";

interface PageProps {
  params: Promise<{ workspace: string; project: string }>;
}

// Pre-render every public project at build time, refresh in the background hourly.
// Slugs that were not known at build time are rendered on first request, then cached.
export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    return await listPublicProjectParams();
  } catch (error) {
    console.warn(
      "[generateStaticParams] database not reachable, nothing pre-rendered",
      error,
    );
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { workspace, project } = await params;
  const found = await getPublicProject(workspace, project);
  return found ? { title: found.name, description: found.description } : {};
}

export default async function PublicProjectPage({ params }: PageProps) {
  const { workspace, project: slug } = await params;
  const project = await getPublicProject(workspace, slug);
  if (!project) notFound();

  return (
    <>
      <header className="bg-grid border-ink border-b-2">
        <div className="mx-auto max-w-4xl px-5 py-16 lg:py-24">
          <Link
            href="/p"
            className="btn-outline inline-flex items-center gap-2 !px-4 !py-2 text-sm"
          >
            <Icon icon={faArrowLeft} className="size-3.5" />
            All public projects
          </Link>
          <p className="text-brand mt-8 text-sm font-bold tracking-widest uppercase">
            {project.workspaceName}
          </p>
          <h1 className="font-display mt-2 text-5xl leading-[1.02] font-extrabold tracking-tight sm:text-6xl">
            {project.name}
          </h1>
          <p className="text-ink-soft mt-4 max-w-2xl text-lg">{project.description}</p>
          <p className="mt-6 flex flex-wrap items-center gap-3 text-sm font-semibold">
            <span className="bg-lime rounded-full px-3 py-1">
              {projectStatusLabel[project.status]}
            </span>
            <span className="text-ink-soft">Owner: {project.owner}</span>
            {project.due && <span className="text-ink-soft">Due {project.due}</span>}
          </p>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-16">
        <div className="sticker p-6">
          <div className="flex items-end justify-between">
            <p className="font-display text-6xl leading-none font-extrabold">
              {project.progress}%
            </p>
            <p className="text-ink-soft text-sm font-semibold">complete</p>
          </div>
          <div className="border-ink bg-paper mt-5 h-5 overflow-hidden rounded-full border-2">
            <div className="bg-brand h-full" style={{ width: `${project.progress}%` }} />
          </div>
        </div>

        <h2 className="font-display mt-12 text-3xl font-extrabold">Tasks</h2>
        <ul className="sticker divide-line mt-5 divide-y-2">
          {project.tasks.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-4">
              <span
                className={cn(
                  "font-medium",
                  t.status === "DONE" && "text-ink-soft line-through",
                )}
              >
                {t.title}
              </span>
              <span className="border-ink shrink-0 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold">
                {taskStatusLabel[t.status]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
