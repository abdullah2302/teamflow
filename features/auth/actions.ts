"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

import { claimInvites } from "./claim";
import { safeNext } from "./redirect";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";

async function getOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto =
      h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function friendlyError(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "weak_password":
      return "That password is too weak. Try a longer one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in.";
    default:
      return error.message;
  }
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = signUpSchema.safeParse(values);
  // Never send the password back to the browser.
  const safeValues = { name: values.name ?? "", email: values.email ?? "" };
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values: safeValues };

  const { name, email, password } = parsed.data;
  const supabase = await createClient();
  const origin = await getOrigin();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name },
      emailRedirectTo: `${origin}/auth/confirm?next=/app`,
    },
  });
  if (error)
    return { status: "error", message: friendlyError(error), values: safeValues };

  // Email confirmation OFF in Supabase: a session already exists, go straight in.
  if (data.session && data.user) {
    await claimInvites(data.user);
    redirect("/app");
  }

  return {
    status: "success",
    message: `We sent a confirmation link to ${email}. Open it to finish creating your account.`,
    values: { email },
  };
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = signInSchema.safeParse(values);
  const safeValues = { email: values.email ?? "" };
  if (!parsed.success)
    return { status: "error", errors: fieldErrors(parsed.error), values: safeValues };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Please confirm your email first. Check your inbox for the link."
        : error.status && error.status >= 500
          ? "Something went wrong on our side. Please try again."
          : "Invalid email or password.";
    return { status: "error", message, values: safeValues };
  }

  if (data.user) await claimInvites(data.user);
  redirect(safeNext(String(formData.get("next") ?? "")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      errors: fieldErrors(parsed.error),
      values: { email: values.email ?? "" },
    };
  }

  const supabase = await createClient();
  const origin = await getOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
  });
  if (error && error.code === "over_email_send_rate_limit") {
    return {
      status: "error",
      message: friendlyError(error),
      values: { email: parsed.data.email },
    };
  }

  // Same answer whether or not the email has an account, so the form cannot be used to find accounts.
  return {
    status: "success",
    message: "If an account exists for that email, a reset link is on its way.",
    values: { email: parsed.data.email },
  };
}

export async function updatePassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const expired =
      error.code === "session_not_found" || error.name === "AuthSessionMissingError";
    return {
      status: "error",
      message: expired
        ? "This reset link has expired. Request a new one."
        : friendlyError(error),
    };
  }

  redirect("/app");
}
