"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { cn } from "@/lib/cn";

export function SubmitButton({
  children,
  pendingLabel = "Saving...",
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={cn("btn-brand disabled:cursor-wait disabled:opacity-60", className)}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
