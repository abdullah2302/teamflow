import type { Metadata } from "next";
import Link from "next/link";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { CreateProjectForm } from "@/features/projects/components/CreateProjectForm";
import { getMembers } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const access = await requireMember(workspace);
  const members = await getMembers(workspace);

  return (
    <div>
      <Link
        href={`/app/${workspace}/projects`}
        className="text-brand text-sm font-bold hover:underline"
      >
        <Icon icon={faArrowLeft} className="mr-1 inline size-3.5" />
        Back to projects
      </Link>
      <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
        New <span className="marker">project</span>
      </h1>
      <p className="text-ink-soft mt-3">
        Give it a name, an owner and (optionally) a due date.
      </p>
      <div className="mt-8">
        <CreateProjectForm
          workspace={workspace}
          currentMemberId={access.member.id}
          members={members.map((m) => ({ id: m.id, name: m.name }))}
        />
      </div>
    </div>
  );
}
