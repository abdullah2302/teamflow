import type { Metadata } from "next";

import { getMembers } from "@/features/workspaces/data";
import { cn } from "@/lib/cn";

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
  const members = await getMembers(workspace);

  return (
    <div>
      <p className="text-brand text-xs font-bold tracking-widest uppercase">Workspace</p>
      <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Team
      </h1>
      <p className="text-ink-soft mt-3">People in this workspace.</p>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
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
    </div>
  );
}
