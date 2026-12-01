import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New password" };

export default async function ResetPasswordPage() {
  // The reset link signs the person in. No session means the link was invalid or expired.
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=link");

  return (
    <>
      <h1 className="font-display text-4xl font-extrabold">
        Choose a new <span className="marker">password</span>
      </h1>
      <p className="text-ink-soft mt-2">Signed in as {user.email}.</p>
      <ResetPasswordForm />
    </>
  );
}
