import type { Metadata } from "next";
import Link from "next/link";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { CreateWorkspaceForm } from "@/features/workspaces/components/CreateWorkspaceForm";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create a team" };

export default async function NewTeamPage() {
  await requireUser();
  return (
    <div className="bg-grid grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/app" className="text-brand text-sm font-bold hover:underline">
          <Icon icon={faArrowLeft} className="mr-1 inline size-3.5" />
          All teams
        </Link>
        <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight">
          Create your <span className="marker">team</span>
        </h1>
        <p className="text-ink-soft mt-2">
          A team is a workspace for your projects, tasks and people.
        </p>
        <div className="sticker mt-8 p-6 sm:p-8">
          <CreateWorkspaceForm />
        </div>
      </div>
    </div>
  );
}
