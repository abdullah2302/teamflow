import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { ProjectDecisionPulse } from "@/features/projects/components/ProjectDecisionPulse";
import {
  getProject,
  getProjectDecisions,
  getProjectPulseUpdates,
} from "@/features/projects/queries";
import { getWeekStartIso } from "@/features/projects/weekly-pulse";
import { requireMember } from "@/lib/auth";

interface PageProps {
  params: Promise<{ workspace: string; projectSlug: string }>;
}

export const metadata: Metadata = { title: "Decisions & weekly pulse" };

export default async function ProjectCollaborationPage({ params }: PageProps) {
  const { workspace, projectSlug } = await params;
  const access = await requireMember(workspace);
  const [project, decisions, pulses] = await Promise.all([
    getProject(workspace, projectSlug),
    getProjectDecisions(workspace, projectSlug),
    getProjectPulseUpdates(workspace, projectSlug),
  ]);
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
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Decisions &amp; weekly pulse
          </h1>
          <p className="text-ink-soft mt-3">
            Keep project decisions and weekly team updates together.
          </p>
        </div>
        <Link
          href={`/app/${workspace}/projects/${projectSlug}/activity`}
          className="border-edge hover:bg-lime hover:text-ink inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-sm font-bold"
        >
          Recent changes
          <Icon icon={faArrowRight} className="size-3.5" />
        </Link>
      </div>
      <ProjectDecisionPulse
        workspace={workspace}
        projectSlug={project.slug}
        decisions={decisions}
        pulses={pulses}
        currentWeekStart={getWeekStartIso(new Date())}
        currentUserId={access.user.id}
        canManage={access.canManage}
      />
    </div>
  );
}
