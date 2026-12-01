import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/features/auth/components/LoginForm";
import { safeNext } from "@/features/auth/redirect";

export const metadata: Metadata = { title: "Log in" };

const notices: Record<string, string> = {
  link: "That link is invalid or has expired. Please request a new one.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const notice = error ? notices[error] : undefined;

  return (
    <>
      <h1 className="font-display text-4xl font-extrabold">
        Welcome <span className="marker">back</span>
      </h1>
      <p className="text-ink-soft mt-2">Log in to open your workspace.</p>
      {notice && (
        <p
          role="alert"
          className="border-edge mt-5 rounded-xl border-2 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500"
        >
          {notice}
        </p>
      )}
      <LoginForm next={next ? safeNext(next) : undefined} />
      <p className="text-ink-soft mt-6 text-center text-sm">
        New to TeamFlow?{" "}
        <Link href="/signup" className="text-brand font-bold underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
