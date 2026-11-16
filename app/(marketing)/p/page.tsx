import type { Metadata } from "next";
import Link from "next/link";

import { listPublicProjects } from "@/features/projects/queries";
import { projectStatusLabel } from "@/features/projects/types";

export const metadata: Metadata = {
  title: "Showcase",
  description: "Public projects shared by TeamFlow workspaces.",
};

// Static page, rebuilt in the background at most once an hour.
export const revalidate = 3600;

async function loadProjects() {
  try {
    return await listPublicProjects();
  } catch (error) {
    console.warn("[showcase] database not reachable at build time", error);
    return [];
  }
}

export default async function ShowcasePage() {
  const projects = await loadProjects();

  return (
    <>
      <section className="bg-grid border-ink border-b-2">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="font-display text-brand text-sm font-bold tracking-widest uppercase">
            Showcase
          </p>
          <h1 className="font-display mt-3 max-w-3xl text-5xl leading-[0.98] font-extrabold tracking-tight sm:text-7xl">
            Projects built in <span className="marker">the open.</span>
          </h1>
          <p className="text-ink-soft mt-6 max-w-xl text-lg">
            Teams can share a read-only view of a project. Here are the ones that are
            public right now.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Link
              key={`${p.workspace.slug}/${p.slug}`}
              href={`/p/${p.workspace.slug}/${p.slug}`}
              className="sticker sticker-hover flex flex-col p-6"
            >
              <span className="border-ink bg-lime w-fit rounded-full border-2 px-3 py-0.5 text-xs font-bold">
                {projectStatusLabel[p.status]}
              </span>
              <h2 className="font-display mt-4 text-2xl leading-tight font-extrabold">
                {p.name}
              </h2>
              <p className="text-ink-soft mt-2 flex-1">{p.description}</p>
              <p className="mt-5 text-sm font-semibold">by {p.workspace.name}</p>
            </Link>
          ))}
        </div>
        {projects.length === 0 && (
          <p className="text-ink-soft">No public projects yet.</p>
        )}
      </section>
    </>
  );
}
