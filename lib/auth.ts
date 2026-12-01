import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export type MemberRole = "OWNER" | "ADMIN" | "MEMBER";

/** The signed-in user, or null. getClaims() verifies the token signature, so the cookie cannot be forged. */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const email = typeof claims.email === "string" ? claims.email : "";
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    typeof meta.full_name === "string" && meta.full_name.trim()
      ? meta.full_name.trim()
      : email.split("@")[0] || "Member";

  return { id: claims.sub, email, name };
});

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export interface WorkspaceAccess {
  user: AuthUser;
  workspace: {
    id: string;
    slug: string;
    name: string;
    plan: "Starter" | "Team" | "Business";
  };
  member: { id: string; role: MemberRole };
  canManage: boolean;
}

const planLabel = { STARTER: "Starter", TEAM: "Team", BUSINESS: "Business" } as const;

/**
 * Authorization gate. Call it at the top of every page, layout and Server Action that touches a team.
 * Pages and layouts render in parallel, so a page must never rely on its layout for protection.
 * A person who is not a member gets a 404, so team URLs are not even confirmed to exist.
 */
export const requireMember = cache(async (slug: string): Promise<WorkspaceAccess> => {
  const user = await requireUser();
  const member = await db.member.findFirst({
    where: { userId: user.id, workspace: { slug } },
    select: {
      id: true,
      role: true,
      workspace: { select: { id: true, slug: true, name: true, plan: true } },
    },
  });
  if (!member) notFound();

  return {
    user,
    workspace: { ...member.workspace, plan: planLabel[member.workspace.plan] },
    member: { id: member.id, role: member.role },
    canManage: member.role === "OWNER" || member.role === "ADMIN",
  };
});
