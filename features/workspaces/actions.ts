"use server";

import { redirect } from "next/navigation";

import { Prisma } from "@/generated/prisma/client";
import { requireMember, requireUser } from "@/lib/auth";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { invalidateMembers, invalidateWorkspace } from "@/features/projects/invalidate";
import { slugify } from "@/lib/slug";
import {
  createWorkspaceMember,
  createWorkspaceRecord,
  deleteWorkspaceRecord,
  deletePendingWorkspaceMember,
  deleteWorkspaceMember,
  findWorkspaceMember,
  findWorkspaceMemberForEdit,
  findWorkspaceMemberForRemoval,
  isWorkspaceSlugTaken,
  renameWorkspaceRecord,
  updateWorkspaceMember,
} from "@/server/data/workspaces";

import { logWorkspaceActivity } from "./audit";
import { sendWorkspaceInvitationEmail } from "./invitation-email";
import {
  addMemberSchema,
  createWorkspaceSchema,
  deleteWorkspaceSchema,
  editMemberSchema,
  renameWorkspaceSchema,
} from "./schemas";

// "new" and "debug" are real routes under /app, so they cannot be team slugs.
const RESERVED_SLUGS = new Set(["new", "debug"]);

async function uniqueWorkspaceSlug(name: string): Promise<string> {
  const base = slugify(name) || "team";
  const root = RESERVED_SLUGS.has(base) ? `${base}-team` : base;
  let slug = root;
  let n = 2;
  while (await isWorkspaceSlugTaken(slug)) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

export async function createWorkspace(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser(); // must be signed in
  const values = formValues(formData);
  const parsed = createWorkspaceSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const slug = await uniqueWorkspaceSlug(parsed.data.name);

  try {
    // The team and its first member (the signed-in user, as Owner) are created together.
    await createWorkspaceRecord({
      name: parsed.data.name,
      slug,
      userId: user.id,
      userName: user.name,
      email: user.email,
    });
  } catch (error) {
    console.error("[createWorkspace]", error);
    return {
      status: "error",
      message: "Could not create the team. Please try again.",
      values,
    };
  }

  redirect(`/app/${slug}`); // redirect() throws, so it must stay outside try/catch
}

export async function renameWorkspace(
  workspaceSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can rename this workspace.",
      values,
    };
  }

  const parsed = renameWorkspaceSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  try {
    await renameWorkspaceRecord(access.workspace.id, parsed.data.name);
  } catch (error) {
    console.error("[renameWorkspace]", error);
    return {
      status: "error",
      message: "Could not rename the workspace. Please try again.",
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    "renamed workspace",
    `${access.workspace.name} to ${parsed.data.name}`,
  );
  invalidateWorkspace(workspaceSlug, "workspace renamed");
  return { status: "success", message: "Workspace name updated." };
}

export async function deleteWorkspace(
  workspaceSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  if (access.member.role !== "OWNER")
    return {
      status: "error",
      message: "Only the workspace owner can delete this workspace.",
      values,
    };

  const parsed = deleteWorkspaceSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };
  if (parsed.data.confirmation !== access.workspace.name)
    return {
      status: "error",
      errors: { confirmation: "Type the workspace name exactly as shown." },
      values,
    };

  try {
    const deleted = await deleteWorkspaceRecord(access.workspace.id, workspaceSlug);
    if (!deleted)
      return {
        status: "error",
        message: "This workspace no longer exists.",
        values,
      };
  } catch (error) {
    console.error("[deleteWorkspace]", error);
    return {
      status: "error",
      message: "Could not delete the workspace. Please try again.",
      values,
    };
  }

  invalidateWorkspace(workspaceSlug, "workspace deleted");
  redirect("/app");
}

export async function addMember(
  workspaceSlug: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = formValues(formData);
  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can add members.",
      values,
    };
  }

  const parsed = addMemberSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const { name, email, role } = parsed.data;
  try {
    // userId stays empty until this person signs up (or logs in) with the same confirmed email.
    await createWorkspaceMember({
      workspaceId: access.workspace.id,
      name,
      email,
      role,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        status: "error",
        errors: { email: "This email is already in the team." },
        values,
      };
    }
    console.error("[addMember]", error);
    return {
      status: "error",
      message: "Could not add the member. Please try again.",
      values,
    };
  }

  try {
    await sendWorkspaceInvitationEmail(email, workspaceSlug);
  } catch (error) {
    console.error("[addMember] Invitation email failed", error);
    await logWorkspaceActivity(
      workspaceSlug,
      access.user.name,
      "created pending invitation, but email delivery failed",
      `${name} (${email})`,
    );
    invalidateMembers(workspaceSlug, `invitation email failed: ${email}`);
    return {
      status: "error",
      message: `The invitation was saved, but we couldn't email ${email}. Check Supabase email settings, then resend the invitation from the team list.`,
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    "invited member",
    `${name} (${email})`,
  );
  invalidateMembers(workspaceSlug, `member invited: ${email}`);
  return {
    status: "success",
    message: `An invitation link was emailed to ${email}. They will join this workspace after opening the link.`,
  };
}

export async function resendInvitation(
  workspaceSlug: string,
  memberId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = _prev.values ?? formValues(formData);
  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can resend invitations.",
      values,
    };
  }

  const member = await findWorkspaceMember(access.workspace.id, memberId);
  if (!member || member.userId !== null) {
    return {
      status: "error",
      message: "This invitation is no longer pending.",
      values,
    };
  }

  try {
    await sendWorkspaceInvitationEmail(member.email, workspaceSlug);
  } catch (error) {
    console.error("[resendInvitation]", error);
    return {
      status: "error",
      message: `We couldn't email ${member.email}. Check Supabase email settings and try again.`,
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    "resent invitation",
    `${member.name} (${member.email})`,
  );
  invalidateMembers(workspaceSlug, `invitation resent: ${member.email}`);
  return {
    status: "success",
    message: `A new invitation link was emailed to ${member.email}.`,
  };
}

export async function editMember(
  workspaceSlug: string,
  memberId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const submitted = formValues(formData);
  const values = {
    name: submitted[`name-${memberId}`] ?? "",
    email: submitted[`email-${memberId}`] ?? "",
    role: submitted[`role-${memberId}`] ?? "",
  };

  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can manage members.",
      values,
    };
  }

  const parsed = editMemberSchema.safeParse(values);
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values };

  const member = await findWorkspaceMemberForEdit(access.workspace.id, memberId);
  if (!member)
    return { status: "error", message: "This member no longer exists.", values };
  if (member.role === "OWNER")
    return {
      status: "error",
      message: "Workspace owners cannot be edited here.",
      values,
    };
  if (member.id === access.member.id && parsed.data.role !== member.role) {
    return {
      status: "error",
      message: "You cannot change your own role.",
      values,
    };
  }

  const { name, email, role } = parsed.data;
  const changes = [
    member.name !== name ? "name" : null,
    member.email !== email ? "email" : null,
    member.role !== role ? "role" : null,
  ].filter((change): change is string => change !== null);
  if (changes.length === 0) return { status: "success", message: "No changes to save." };

  try {
    await updateWorkspaceMember({
      workspaceId: access.workspace.id,
      memberId: member.id,
      name,
      email,
      role,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        status: "error",
        errors: { email: "This email is already in the team." },
        values,
      };
    }
    console.error("[editMember]", error);
    return {
      status: "error",
      message: "Could not update the member. Please try again.",
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    `updated member (${changes.join(", ")})`,
    name,
  );
  invalidateMembers(workspaceSlug, `member updated: ${email}`);
  return { status: "success", message: `${name}'s information was updated.` };
}

export async function deleteMember(
  workspaceSlug: string,
  memberId: string,
  _prev: FormState,
  _formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = _prev.values ?? formValues(_formData);

  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can manage members.",
      values,
    };
  }
  if (memberId === access.member.id) {
    return {
      status: "error",
      message: "You cannot remove yourself from this workspace.",
      values,
    };
  }

  const member = await findWorkspaceMemberForRemoval(access.workspace.id, memberId);
  if (!member)
    return {
      status: "error",
      message: "This member no longer exists.",
      values,
    };
  if (member.role === "OWNER")
    return {
      status: "error",
      message: "Workspace owners cannot be removed.",
      values,
    };
  if (!member.userId) {
    return {
      status: "error",
      message: "This is a pending invitation. Cancel the invitation instead.",
      values,
    };
  }
  if (member._count.ownedProjects > 0) {
    return {
      status: "error",
      message: "Reassign this member's projects before removing them.",
      values,
    };
  }

  try {
    const deleted = await deleteWorkspaceMember(access.workspace.id, member.id);
    if (!deleted)
      return {
        status: "error",
        message: "This member no longer exists.",
        values,
      };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return {
        status: "error",
        message: "Reassign this member's projects before removing them.",
        values,
      };
    }
    console.error("[deleteMember]", error);
    return {
      status: "error",
      message: "Could not remove the member. Please try again.",
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    "removed member",
    member.name,
  );
  invalidateMembers(workspaceSlug, `member removed: ${member.name}`);
  return { status: "success", message: `${member.name} was removed from the workspace.` };
}

export async function cancelInvitation(
  workspaceSlug: string,
  memberId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireMember(workspaceSlug);
  const values = _prev.values ?? formValues(formData);

  if (!access.canManage) {
    return {
      status: "error",
      message: "Only owners and admins can manage invitations.",
      values,
    };
  }
  if (memberId === access.member.id) {
    return {
      status: "error",
      message: "You cannot cancel your own membership.",
      values,
    };
  }

  const member = await findWorkspaceMemberForRemoval(access.workspace.id, memberId);
  if (!member || member.userId !== null) {
    return {
      status: "error",
      message: "This invitation is no longer pending.",
      values,
    };
  }
  if (member.role === "OWNER") {
    return {
      status: "error",
      message: "Workspace owners cannot be removed.",
      values,
    };
  }
  if (member._count.ownedProjects > 0) {
    return {
      status: "error",
      message: "Reassign this member's projects before canceling the invitation.",
      values,
    };
  }

  try {
    const deleted = await deletePendingWorkspaceMember({
      memberId: member.id,
      workspaceId: access.workspace.id,
    });
    if (deleted === 0) {
      return {
        status: "error",
        message: "This invitation is no longer pending.",
        values,
      };
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return {
        status: "error",
        message: "Reassign this member's projects before canceling the invitation.",
        values,
      };
    }
    console.error("[cancelInvitation]", error);
    return {
      status: "error",
      message: "Could not cancel the invitation. Please try again.",
      values,
    };
  }

  await logWorkspaceActivity(
    workspaceSlug,
    access.user.name,
    "canceled invitation",
    `${member.name} (${member.email})`,
  );
  invalidateMembers(workspaceSlug, `invitation canceled: ${member.email}`);
  return { status: "success", message: `Invitation for ${member.name} was canceled.` };
}
