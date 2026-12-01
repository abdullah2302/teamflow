"use server";

import { redirect } from "next/navigation";

import { Prisma } from "@/generated/prisma/client";
import { requireMember, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { invalidateMembers } from "@/features/projects/invalidate";
import { slugify } from "@/lib/slug";

import { addMemberSchema, createWorkspaceSchema } from "./schemas";

// "new" and "debug" are real routes under /app, so they cannot be team slugs.
const RESERVED_SLUGS = new Set(["new", "debug"]);

async function uniqueWorkspaceSlug(name: string): Promise<string> {
  const base = slugify(name) || "team";
  const root = RESERVED_SLUGS.has(base) ? `${base}-team` : base;
  let slug = root;
  let n = 2;
  while (await db.workspace.findUnique({ where: { slug }, select: { id: true } })) {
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
    await db.workspace.create({
      data: {
        name: parsed.data.name,
        slug,
        plan: "STARTER",
        members: {
          create: {
            userId: user.id,
            name: user.name,
            email: user.email.toLowerCase(),
            role: "OWNER",
          },
        },
      },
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
    await db.member.create({
      data: { workspaceId: access.workspace.id, name, email, role },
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

  invalidateMembers(workspaceSlug, `member invited: ${email}`);
  return {
    status: "success",
    message: `${name} was invited. They join automatically when they sign up or log in with ${email}.`,
  };
}
