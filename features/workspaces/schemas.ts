import { z } from "zod";

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(60, "Keep the team name under 60 characters"),
});

export const renameWorkspaceSchema = createWorkspaceSchema;

export const deleteWorkspaceSchema = z.object({
  confirmation: z.string().trim().min(1, "Type the workspace name to confirm deletion."),
});

export const addMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter the member's name")
    .max(60, "Keep the name under 60 characters"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export const editMemberSchema = addMemberSchema;
