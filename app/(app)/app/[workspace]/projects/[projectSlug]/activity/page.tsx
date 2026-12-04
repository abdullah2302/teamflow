import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { ProjectActivityPanel } from "@/features/projects/components/ProjectActivityPanel";
import { getProject } from "@/features/projects/queries";
import { requireMember } from "@/lib/auth";

interface PageProps {
  params: Promise<{ workspace: string; projectSlug: string }>;
}

export const metadata: Metadata = { title: "Recent changes" };

export default async function ProjectActivityPage({ params }: PageProps) {
  const { workspace, projectSlug } = await params;
  await requireMember(workspace);

  const project = await getProject(workspace, projectSlug);
  if (!project) notFound();

  return (
    <div>
      <Link
        href={`/app/${workspace}/projects/${projectSlug}`}
        className="text-brand text-sm font-bold hover:underline"
      >
        <Icon icon={faArrowLeft} className="mr-1 inline size-3.5" />
        Back to project
      </Link>
      <p className="text-brand mt-6 text-xs font-bold tracking-widest uppercase">
        {project.name}
      </p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Recent changes
      </h1>
      <p className="text-ink-soft mt-3">
        Task updates and activity recorded for this project.
      </p>
      <div className="mt-8">
        <ProjectActivityPanel workspace={workspace} projectSlug={projectSlug} />
      </div>
    </div>
  );
}
