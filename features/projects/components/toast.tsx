"use client";

import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  faCheck,
  faTriangleExclamation,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";

// A dependency-free toast system: a tiny module-level store + one <Toaster/> mounted once.
// Any client component can call pushToast() — e.g. when an optimistic action fails and
// the UI rolls back.

export interface ToastItem {
  id: number;
  message: string;
  tone: "error" | "success";
}

type Listener = (items: ToastItem[]) => void;

const listeners = new Set<Listener>();
let items: ToastItem[] = [];
const emptyItems: ToastItem[] = [];
let nextId = 1;

function emit(): void {
  for (const l of listeners) l([...items]);
}

export function pushToast(message: string, tone: ToastItem["tone"] = "error"): void {
  const item: ToastItem = { id: nextId++, message, tone };
  items = [...items, item];
  emit();
  setTimeout(() => dismissToast(item.id), 5000);
}

export function dismissToast(id: number): void {
  items = items.filter((t) => t.id !== id);
  emit();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Toaster(): ReactNode {
  const toasts = useSyncExternalStore(
    subscribe,
    () => items,
    () => emptyItems,
  );

  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="alert"
          className={
            t.tone === "error"
              ? "border-edge bg-surface text-ink pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-4 text-sm font-semibold shadow-lg"
              : "border-line bg-lime text-ink pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-4 text-sm font-semibold shadow-lg"
          }
        >
          <Icon
            icon={t.tone === "error" ? faTriangleExclamation : faCheck}
            className="mt-0.5 size-4 shrink-0"
          />
          <span className="flex-1">{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-ink-soft hover:text-ink text-xs font-bold"
          >
            <Icon icon={faXmark} className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
