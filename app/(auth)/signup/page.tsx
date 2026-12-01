import type { Metadata } from "next";
import Link from "next/link";

import { SignupForm } from "@/features/auth/components/SignupForm";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-extrabold">
        Create your <span className="marker">account</span>
      </h1>
      <p className="text-ink-soft mt-2">
        Start your 14-day free trial. No credit card needed.
      </p>
      <SignupForm />
      <p className="text-ink-soft mt-6 text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-brand font-bold underline">
          Log in
        </Link>
      </p>
    </>
  );
}
