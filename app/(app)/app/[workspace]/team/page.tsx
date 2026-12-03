import type { Metadata } from "next";

import { AddMemberForm } from "@/features/workspaces/components/AddMemberForm";
import { MemberDirectory } from "@/features/workspaces/components/MemberDirectory";
import { RenameWorkspaceForm } from "@/features/workspaces/components/RenameWorkspaceForm";
import { WorkspaceAuditLog } from "@/features/workspaces/components/WorkspaceAuditLog";
import { getMembers, getWorkspaceAuditLog } from "@/features/workspaces/data";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const access = await requireMember(workspace);
  const [members, audit] = await Promise.all([
    getMembers(workspace),
    access.canManage ? getWorkspaceAuditLog(workspace) : Promise.resolve([]),
  ]);

  return (
    <div>
      <p className="text-brand text-xs font-bold tracking-widest uppercase">Workspace</p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Team
      </h1>
      <p className="text-ink-soft mt-3">People in this workspace.</p>

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[1.6fr_1fr]">
        <MemberDirectory
          members={members}
          workspace={workspace}
          currentMemberId={access.member.id}
          canManage={access.canManage}
        />
        <aside className="space-y-6">
          {access.canManage ? (
            <>
              <RenameWorkspaceForm workspace={workspace} name={access.workspace.name} />
              <AddMemberForm workspace={workspace} />
            </>
          ) : (
            <p className="sticker text-ink-soft p-5 text-sm">
              Only owners and admins can manage this workspace.
            </p>
          )}
        </aside>
      </div>
      {access.canManage && <WorkspaceAuditLog events={audit} />}
    </div>
  );
}
