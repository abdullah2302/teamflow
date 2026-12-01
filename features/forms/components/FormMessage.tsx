import type { FormState } from "@/lib/form";
import { cn } from "@/lib/cn";

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  const ok = state.status === "success";
  return (
    <p
      role={ok ? "status" : "alert"}
      className={cn(
        "border-edge rounded-xl border-2 px-4 py-3 text-sm font-semibold",
        ok ? "bg-lime text-ink" : "bg-red-500/10 text-red-500",
      )}
    >
      {state.message}
    </p>
  );
}
