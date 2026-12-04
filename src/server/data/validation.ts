import "server-only";

import { z } from "zod";

export const identifierSchema = z.string().trim().min(1).max(191);
export const workspaceSlugSchema = z.string().trim().min(1).max(80);
export const projectSlugSchema = z.string().trim().min(1).max(80);

export function parseDataInput<T>(schema: z.ZodType<T>, input: unknown): T {
  return schema.parse(input);
}
