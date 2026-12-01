import type { Metadata } from "next";

import { AddMemberForm } from "@/features/workspaces/components/AddMemberForm";
import { getMembers } from "@/features/workspaces/data";
import { cn } from "@/lib/cn";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Team" };

const colors = [
  "bg-brand text-white",
  "bg-lime text-ink",
  "bg-amber text-ink",
  "bg-signal text-ink",
];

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
      <p className="text-brand text-xs font-bold tracking-widest uppercase">Workspace</p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Team
      </h1>
      <p className="text-ink-soft mt-3">People in this workspace.</p>

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[1.6fr_1fr]">
        <ul className="grid gap-6 sm:grid-cols-2">
          {members.map((m, i) => (
            <li key={m.id} className="sticker sticker-hover flex items-center gap-4 p-5">
              <span
                className={cn(
                  "border-edge font-display grid size-14 shrink-0 place-items-center rounded-full border-2 text-xl font-extrabold",
                  colors[i % colors.length],
                )}
              >
                {m.name.charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="font-display truncate text-lg font-bold">{m.name}</p>
                <p className="text-ink-soft truncate text-sm">{m.email}</p>
                <p className="mt-1 text-xs font-semibold">
                  <span className="border-edge rounded-full border-2 px-2 py-0.5">
                    {m.role}
                  </span>{" "}
                  <span className="text-ink-soft">
                    {m.ownedProjects} project(s) · {m.openTasks} open task(s)
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        {access.canManage ? (
          <AddMemberForm workspace={workspace} />
        ) : (
          <p className="sticker text-ink-soft p-5 text-sm">
            Only owners and admins can add members.
          </p>
        )}
      </div>
    </div>
  );
}
