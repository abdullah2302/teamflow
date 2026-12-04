import "server-only";

import { cacheTags, invalidateTags } from "@/lib/cache";
import {
  attachPendingWorkspaceInvites,
  findPendingWorkspaceInvites,
} from "@/server/data/workspaces";

import { logWorkspaceActivity } from "@/features/workspaces/audit";

/**
 * When someone is invited, a Member row is created with their email and no userId.
 * Once that person has a CONFIRMED Supabase account with the same email, we attach it.
 * Requiring a confirmed email stops someone from claiming an invite by signing up with another person's address.
 */
export async function claimInvites(
  user: { id: string; email?: string | null; email_confirmed_at?: string | null },
  // revalidateTag cannot run while a Server Component renders, so pages pass false
  // and rely on the short lifetime of the members cache instead.
  options: { invalidate: boolean } = { invalidate: true },
): Promise<number> {
  if (!user.email || !user.email_confirmed_at) return 0;
  try {
    const email = user.email.toLowerCase();
    const pending = options.invalidate ? await findPendingWorkspaceInvites(email) : [];
    const claimedCount = await attachPendingWorkspaceInvites(email, user.id);
    if (options.invalidate) {
      await Promise.all(
        pending.map((member) =>
          logWorkspaceActivity(
            member.workspace.slug,
            member.name,
            "joined workspace",
            `${member.name} (${member.email})`,
          ),
        ),
      );
      invalidateTags(
        pending.flatMap((member) => [
          cacheTags.workspace(member.workspace.slug),
          cacheTags.members(member.workspace.slug),
          cacheTags.activity(member.workspace.slug),
        ]),
        "invitation claimed",
      );
    }
    return claimedCount;
  } catch (error) {
    console.error("[claimInvites]", error);
    return 0;
  }
}
