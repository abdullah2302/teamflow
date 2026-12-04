import type { Metadata } from "next";
import Link from "next/link";
import { faLayerGroup, faPlus } from "@fortawesome/free-solid-svg-icons";

import { claimInvites } from "@/features/auth/claim";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { Icon } from "@/features/icons/Icon";
import { getWorkspaceCards } from "@/features/workspaces/data";
import { requireUser } from "@/lib/auth";
import { cacheDebugEnabled } from "@/lib/cache";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your teams" };

// The list changes whenever someone creates a team, so never pre-render it at build time.
export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const user = await requireUser();

  // If someone invited this email after the last login, attach the invitation now.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) await claimInvites(data.user, { invalidate: false });

  const teams = await getWorkspaceCards(user.id);

  return (
    <div className="bg-grid min-h-screen">
      <header className="border-edge bg-paper/90 flex items-center justify-between border-b-2 px-5 py-4 lg:px-10">
        <Link href="/" className="font-display text-xl font-extrabold">
          TeamFlow <Icon icon={faLayerGroup} className="text-brand ml-1 inline size-4" />
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-ink-soft hidden text-sm sm:inline">{user.email}</span>
          <LogoutButton className="text-sm font-semibold hover:underline" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-14">
        <p className="text-brand text-xs font-bold tracking-widest uppercase">
          Workspaces
        </p>
        <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Your <span className="marker">teams</span>
        </h1>
        <p className="text-ink-soft mt-3">
          {teams.length > 0
            ? "Pick a team to open, or create a new one."
            : `Welcome, ${user.name}. Create your first team to get started. If someone invited you, ask them to use ${user.email}.`}
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <Link
              key={t.slug}
              href={`/app/${t.slug}`}
              className="sticker sticker-hover block p-6"
            >
              <span className="border-edge bg-lime text-ink rounded-full border-2 px-2.5 py-0.5 text-xs font-bold">
                {t.role}
              </span>
              <h2 className="font-display mt-4 text-2xl leading-tight font-extrabold">
                {t.name}
              </h2>
              <p className="text-ink-soft mt-2 text-sm">
                {t.projects} project(s) · {t.members} member(s) · {t.plan} plan
              </p>
            </Link>
          ))}

          <Link
            href="/app/new"
            className="border-edge hover:bg-lime hover:text-ink grid min-h-40 place-items-center rounded-[1.25rem] border-2 border-dashed p-6 text-center transition-colors"
          >
            <span>
              <span className="font-display flex justify-center text-4xl font-extrabold">
                <Icon icon={faPlus} className="size-7" />
              </span>
              <span className="font-display text-lg font-bold">Create a team</span>
            </span>
          </Link>
        </div>
        {cacheDebugEnabled() && (
          <p className="text-ink-soft mt-12 text-xs">
            Developer tools:{" "}
            <Link href="/app/debug/cache" className="text-brand font-bold underline">
              Cache debug
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}
