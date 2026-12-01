import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-extrabold">
        Reset your <span className="marker">password</span>
      </h1>
      <p className="text-ink-soft mt-2">Enter your email and we will send you a link.</p>
      <ForgotPasswordForm />
      <p className="text-ink-soft mt-6 text-center text-sm">
        <Link href="/login" className="text-brand font-bold underline">
          Back to log in
        </Link>
      </p>
    </>
  );
}
