import { z } from "zod";

const optionalDate = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || !Number.isNaN(Date.parse(value)),
    "Enter a valid date",
  );

const dependencyIds = z
  .array(z.string().min(1))
  .max(200, "A task can have at most 200 dependencies.")
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "A dependency was selected more than once.",
  );

const labelIds = z
  .array(z.string().min(1))
  .max(20, "A task can have at most 20 labels.")
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "A label was selected more than once.",
  );

export const workspaceLabelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Label names must be at least 2 characters.")
    .max(32, "Keep label names under 32 characters."),
  color: z.enum(["VIOLET", "BLUE", "LIME", "AMBER", "ROSE", "SLATE"]),
});

export const projectDecisionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Decision title must be at least 3 characters.")
    .max(160, "Keep the decision title under 160 characters."),
  rationale: z
    .string()
    .trim()
    .min(3, "Add context for this decision.")
    .max(4000, "Keep decision context under 4000 characters."),
});

export const projectPulseSchema = z.object({
  wins: z.string().trim().min(1, "Add at least one win or progress update.").max(2000),
  risks: z.string().trim().max(2000),
  focus: z.string().trim().min(1, "Add the next week's focus.").max(2000),
});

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
  description: z.string().trim().max(4000, "Keep the description under 4000 characters"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  assigneeId: z.string(), // "" means unassigned
  dueDate: optionalDate,
  labelIds,
  dependencyIds,
});

export const taskCommentSchema = z
  .string()
  .trim()
  .min(1, "Write a comment before posting.")
  .max(2000, "Keep comments under 2000 characters.");

export const meetingActionItemsSchema = z
  .array(
    z.object({
      title: z
        .string()
        .trim()
        .min(2, "Task titles must be at least 2 characters.")
        .max(120, "Task titles must be under 120 characters."),
      assigneeId: z.string(),
      dueDate: optionalDate,
      priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
    }),
  )
  .min(1, "Add at least one action item.")
  .max(20, "Add no more than 20 action items at a time.");

/** Same fields as create, plus the id of the task being edited. */
export const editTaskSchema = createTaskSchema.extend({
  taskId: z.string().min(1, "Missing task id"),
});

export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]);

/** One column in a move payload: the status plus the ordered list of task ids. */
const moveColumnsListSchema = z
  .array(
    z.object({
      status: taskStatusSchema,
      ids: z.array(z.string().min(1)).max(200),
    }),
  )
  .min(1)
  .max(4);

/**
 * Parse + validate the JSON drag-and-drop payload coming from the client.
 * Returns null when the payload is missing or malformed (never throws).
 */
export function parseMoveColumns(
  raw: string | null | undefined,
): { status: z.infer<typeof taskStatusSchema>; ids: string[] }[] | null {
  if (!raw) return null;
  try {
    return moveColumnsListSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
