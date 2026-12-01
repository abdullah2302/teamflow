import type { ZodError } from "zod";

// Shared shape for every form that uses useActionState + a Server Action.
export interface FormState {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: Record<string, string>;
  /** Submitted values, sent back so the form does not lose what the user typed. */
  values?: Record<string, string>;
}

export const initialFormState: FormState = { status: "idle" };

export function formValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) out[key] = value;
  }
  return out;
}

/** First error message per field. */
export function fieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
