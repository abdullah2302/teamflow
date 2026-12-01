import { z } from "zod";

const optionalDate = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || !Number.isNaN(Date.parse(value)),
    "Enter a valid date",
  );

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(80, "Keep the name under 80 characters"),
  description: z.string().trim().max(300, "Keep the description under 300 characters"),
  status: z.enum(["PLANNING", "ACTIVE", "DONE"]),
  dueDate: optionalDate,
  ownerId: z.string().min(1, "Choose an owner"),
  isPublic: z.boolean(),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters")
    .max(120, "Keep the title under 120 characters"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  assigneeId: z.string(), // "" means unassigned
  dueDate: optionalDate,
});

export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]);
