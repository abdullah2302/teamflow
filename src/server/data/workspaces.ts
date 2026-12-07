import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { parseDataInput } from "@/server/data/validation";

const id = z.string().trim().min(1).max(191);
const slug = z.string().trim().min(1).max(80);
type WorkspaceMemberRole = "OWNER" | "ADMIN" | "MEMBER";
const memberInputSchema = z.object({
  workspaceId: id,
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export async function isWorkspaceSlugTaken(slugValue: string): Promise<boolean> {
  const input = parseDataInput(z.object({ slug }), { slug: slugValue });
  return Boolean(
    await db.workspace.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    }),
  );
}

export async function createWorkspaceRecord(input: {
  name: string;
  slug: string;
  userId: string;
  userName: string;
  email: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      name: z.string().trim().min(2).max(60),
      slug,
      userId: id,
      userName: z.string().trim().min(1).max(120),
      email: z.string().trim().toLowerCase().email().max(254),
    }),
    input,
  );
  await db.workspace.create({
    data: {
      name: data.name,
      slug: data.slug,
      plan: "STARTER",
      members: {
        create: {
          userId: data.userId,
          name: data.userName,
          email: data.email,
          role: "OWNER",
        },
      },
    },
  });
}

export async function renameWorkspaceRecord(
  workspaceId: string,
  name: string,
): Promise<void> {
  const input = parseDataInput(
    z.object({ workspaceId: id, name: z.string().trim().min(2).max(60) }),
    { workspaceId, name },
  );
  await db.workspace.update({
    where: { id: input.workspaceId },
    data: { name: input.name },
  });
}

export async function deleteWorkspaceRecord(
  workspaceId: string,
  workspaceSlug: string,
): Promise<boolean> {
  const input = parseDataInput(z.object({ workspaceId: id, workspaceSlug: slug }), {
    workspaceId,
    workspaceSlug,
  });
  return db.$transaction(async (tx) => {
    const deleted = await tx.workspace.deleteMany({
      where: { id: input.workspaceId, slug: input.workspaceSlug },
    });
    if (deleted.count !== 1) return false;

    await tx.activityLog.deleteMany({ where: { workspace: input.workspaceSlug } });
    return true;
  });
}

export async function createWorkspaceMember(input: {
  workspaceId: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
}): Promise<void> {
  const data = parseDataInput(memberInputSchema, input);
  await db.member.create({ data });
}

export async function findWorkspaceMember(
  workspaceId: string,
  memberId: string,
): Promise<{ id: string; name: string; email: string; userId: string | null } | null> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.member.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId },
    select: { id: true, name: true, email: true, userId: true },
  });
}

export async function findWorkspaceMemberForEdit(
  workspaceId: string,
  memberId: string,
): Promise<{
  id: string;
  name: string;
  email: string;
  role: WorkspaceMemberRole;
} | null> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.member.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId },
    select: { id: true, name: true, email: true, role: true },
  });
}

export async function updateWorkspaceMember(input: {
  workspaceId: string;
  memberId: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      workspaceId: id,
      memberId: id,
      name: z.string().trim().min(2).max(60),
      email: z.string().trim().toLowerCase().email().max(254),
      role: z.enum(["ADMIN", "MEMBER"]),
    }),
    input,
  );
  const updated = await db.member.updateMany({
    where: { id: data.memberId, workspaceId: data.workspaceId },
    data: { name: data.name, email: data.email, role: data.role },
  });
  if (updated.count !== 1)
    throw new Error("The member no longer exists in this workspace.");
}

export async function findWorkspaceMemberForRemoval(
  workspaceId: string,
  memberId: string,
): Promise<{
  id: string;
  name: string;
  role: WorkspaceMemberRole;
  userId: string | null;
  email: string;
  _count: { ownedProjects: number };
} | null> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  return db.member.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      userId: true,
      _count: { select: { ownedProjects: true } },
    },
  });
}

export async function deleteWorkspaceMember(
  workspaceId: string,
  memberId: string,
): Promise<boolean> {
  const input = parseDataInput(z.object({ workspaceId: id, memberId: id }), {
    workspaceId,
    memberId,
  });
  const deleted = await db.member.deleteMany({
    where: { id: input.memberId, workspaceId: input.workspaceId },
  });
  return deleted.count === 1;
}

export async function deletePendingWorkspaceMember(input: {
  workspaceId: string;
  memberId: string;
}): Promise<number> {
  const data = parseDataInput(z.object({ workspaceId: id, memberId: id }), input);
  const result = await db.member.deleteMany({
    where: {
      id: data.memberId,
      workspaceId: data.workspaceId,
      userId: null,
    },
  });
  return result.count;
}

export async function getWorkspaceMemberForUser(userId: string, workspaceSlug: string) {
  const input = parseDataInput(z.object({ userId: id, workspaceSlug: slug }), {
    userId,
    workspaceSlug,
  });
  return db.member.findFirst({
    where: { userId: input.userId, workspace: { slug: input.workspaceSlug } },
    select: {
      id: true,
      role: true,
      workspace: { select: { id: true, slug: true, name: true, plan: true } },
    },
  });
}

export async function findPendingWorkspaceInvites(email: string) {
  const input = parseDataInput(
    z.object({ email: z.string().trim().toLowerCase().email().max(254) }),
    { email },
  );
  return db.member.findMany({
    where: { email: input.email, userId: null },
    select: { name: true, email: true, workspace: { select: { slug: true } } },
  });
}

export async function attachPendingWorkspaceInvites(
  email: string,
  userId: string,
): Promise<number> {
  const input = parseDataInput(
    z.object({
      email: z.string().trim().toLowerCase().email().max(254),
      userId: id,
    }),
    { email, userId },
  );
  const result = await db.member.updateMany({
    where: { email: input.email, userId: null },
    data: { userId: input.userId },
  });
  return result.count;
}
