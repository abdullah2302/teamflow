import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { AddMemberForm } from "@/features/workspaces/components/AddMemberForm";
import { requireMember } from "@/lib/auth";

interface PageProps {
  params: Promise<{ workspace: string }>;
}

export const metadata: Metadata = { title: "Invite team members" };

export default async function InviteMembersPage({ params }: PageProps) {
  const { workspace } = await params;
  const access = await requireMember(workspace);
  if (!access.canManage) notFound();

  return (
    <div>
      <Link
        href={`/app/${workspace}/team`}
        className="text-brand text-sm font-bold hover:underline"
      >
        <Icon icon={faArrowLeft} className="mr-1 inline size-3.5" />
        Back to team
      </Link>
      <p className="text-brand mt-6 text-xs font-bold tracking-widest uppercase">
        Workspace
      </p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Invite team members
      </h1>
      <p className="text-ink-soft mt-3 max-w-xl">
        Send an invitation link by email so new members can join this workspace.
      </p>
      <div className="mt-8 max-w-xl">
        <AddMemberForm workspace={workspace} />
      </div>
    </div>
  );
}
