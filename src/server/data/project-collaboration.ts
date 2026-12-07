import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { parseDataInput } from "@/server/data/validation";

const id = z.string().trim().min(1).max(191);
const workspaceSlug = z.string().trim().min(1).max(80);
const projectSlug = z.string().trim().min(1).max(80);
const title = z.string().trim().min(3).max(160);
const rationale = z.string().trim().min(3).max(4000);
const pulseText = z.string().trim().max(2000);
const weekStart = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

export async function createProjectDecisionRecord(input: {
  projectId: string;
  title: string;
  rationale: string;
  authorUserId: string;
  authorName: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      projectId: id,
      title,
      rationale,
      authorUserId: id,
      authorName: z.string().trim().min(1).max(120),
    }),
    input,
  );
  await db.projectDecision.create({ data });
}

export async function findProjectDecisionForMutation(input: {
  workspace: string;
  project: string;
  decisionId: string;
}): Promise<{ id: string; title: string; authorUserId: string } | null> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      decisionId: id,
    }),
    input,
  );
  return db.projectDecision.findFirst({
    where: {
      id: data.decisionId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: { id: true, title: true, authorUserId: true },
  });
}

export async function updateProjectDecisionRecord(input: {
  workspace: string;
  project: string;
  decisionId: string;
  title: string;
  rationale: string;
}): Promise<boolean> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      decisionId: id,
      title,
      rationale,
    }),
    input,
  );
  const result = await db.projectDecision.updateMany({
    where: {
      id: data.decisionId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    data: { title: data.title, rationale: data.rationale },
  });
  return result.count === 1;
}

export async function deleteProjectDecisionRecord(input: {
  workspace: string;
  project: string;
  decisionId: string;
}): Promise<boolean> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      decisionId: id,
    }),
    input,
  );
  const result = await db.projectDecision.deleteMany({
    where: {
      id: data.decisionId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
  });
  return result.count === 1;
}

export async function findProjectPulseForWeek(input: {
  workspace: string;
  project: string;
  weekStart: string;
}): Promise<{ id: string; authorUserId: string } | null> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      weekStart,
    }),
    input,
  );
  return db.projectPulse.findFirst({
    where: {
      weekStart: new Date(`${data.weekStart}T00:00:00.000Z`),
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: { id: true, authorUserId: true },
  });
}

export async function findProjectPulseForMutation(input: {
  workspace: string;
  project: string;
  pulseId: string;
}): Promise<{ id: string; authorUserId: string; weekStart: Date } | null> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      pulseId: id,
    }),
    input,
  );
  return db.projectPulse.findFirst({
    where: {
      id: data.pulseId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    select: { id: true, authorUserId: true, weekStart: true },
  });
}

export async function createProjectPulseRecord(input: {
  projectId: string;
  weekStart: string;
  wins: string;
  risks: string;
  focus: string;
  authorUserId: string;
  authorName: string;
}): Promise<void> {
  const data = parseDataInput(
    z.object({
      projectId: id,
      weekStart,
      wins: z.string().trim().min(1).max(2000),
      risks: pulseText,
      focus: z.string().trim().min(1).max(2000),
      authorUserId: id,
      authorName: z.string().trim().min(1).max(120),
    }),
    input,
  );
  await db.projectPulse.create({
    data: {
      ...data,
      weekStart: new Date(`${data.weekStart}T00:00:00.000Z`),
    },
  });
}

export async function updateProjectPulseRecord(input: {
  workspace: string;
  project: string;
  pulseId: string;
  wins: string;
  risks: string;
  focus: string;
}): Promise<boolean> {
  const data = parseDataInput(
    z.object({
      workspace: workspaceSlug,
      project: projectSlug,
      pulseId: id,
      wins: z.string().trim().min(1).max(2000),
      risks: pulseText,
      focus: z.string().trim().min(1).max(2000),
    }),
    input,
  );
  const result = await db.projectPulse.updateMany({
    where: {
      id: data.pulseId,
      project: { slug: data.project, workspace: { slug: data.workspace } },
    },
    data: { wins: data.wins, risks: data.risks, focus: data.focus },
  });
  return result.count === 1;
}
