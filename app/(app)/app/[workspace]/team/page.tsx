import type { Metadata } from "next";
import Link from "next/link";

import { MemberDirectory } from "@/features/workspaces/components/MemberDirectory";
import { getMembers } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const access = await requireMember(workspace);
  const members = await getMembers(workspace);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand text-xs font-bold tracking-widest uppercase">
            Workspace
          </p>
          <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Team
          </h1>
          <p className="text-ink-soft mt-3">People in this workspace.</p>
        </div>
        {access.canManage && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/app/${workspace}/team/invite`}
              className="border-edge hover:bg-lime rounded-full border-2 px-4 py-2 text-sm font-bold"
            >
              Invite members
            </Link>
            <Link
              href={`/app/${workspace}/team/audit`}
              className="border-edge hover:bg-lime rounded-full border-2 px-4 py-2 text-sm font-bold"
            >
              Workspace audit history
            </Link>
          </div>
        )}
      </div>

      <div className="mt-8">
        <MemberDirectory
          members={members}
          workspace={workspace}
          currentMemberId={access.member.id}
          canManage={access.canManage}
        />
      </div>
    </div>
  );
}
