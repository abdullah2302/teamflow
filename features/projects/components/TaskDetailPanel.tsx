"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";
import { getTaskDetails, addTaskComment } from "@/features/projects/actions";
import {
  taskPriorityLabel,
  taskLabelColorClass,
  taskStatusLabel,
  type TaskDetails,
} from "@/features/projects/types";

export function TaskDetailPanel({
  workspace,
  projectSlug,
  taskId,
  onClose,
}: {
  workspace: string;
  projectSlug: string;
  taskId: string;
  onClose: () => void;
}) {
  const [task, setTask] = useState<TaskDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const headingId = `task-details-${taskId}`;

  const refreshDetails = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await getTaskDetails(workspace, projectSlug, taskId);
      if (!result) {
        setLoadError("This task no longer exists.");
        setTask(null);
      } else {
        setTask(result);
      }
    } catch (error) {
      console.error("[TaskDetailPanel]", error);
      setLoadError("Could not load task details. Please try again.");
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [projectSlug, taskId, workspace]);

  useEffect(() => {
    void refreshDetails();
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (!panelRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [onClose, refreshDetails]);

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body") ?? "");
    setCommentError(null);
    startTransition(async () => {
      try {
        const result = await addTaskComment(workspace, projectSlug, taskId, body);
        if (!result.ok) {
          setCommentError(result.error);
          return;
        }
        formRef.current?.reset();
        await refreshDetails();
      } catch (error) {
        console.error("[TaskDetailPanel] comment submission failed", error);
        setCommentError("Could not post your comment. Please try again.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Close task details"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/40"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="bg-surface text-ink relative flex h-full w-full max-w-xl flex-col shadow-2xl"
      >
        <header className="border-line flex items-start justify-between gap-4 border-b p-5 sm:p-6">
          <div className="min-w-0">
            <p className="text-brand text-xs font-bold tracking-widest uppercase">
              Task details
            </p>
            <h2 id={headingId} className="font-display mt-1 text-2xl font-extrabold">
              {task?.title ?? (loading ? "Loading task…" : "Task unavailable")}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close task details"
            onClick={onClose}
            className="text-ink-soft hover:bg-paper hover:text-ink rounded-lg p-2"
          >
            <Icon icon={faXmark} className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-7 overflow-y-auto p-5 sm:p-6">
          {loading && <p role="status">Loading task details…</p>}
          {loadError && (
            <div>
              <p role="alert" className="text-sm font-semibold text-red-600">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void refreshDetails()}
                className="text-brand mt-2 text-sm font-bold hover:underline"
              >
                Try again
              </button>
            </div>
          )}
          {task && (
            <>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <Detail label="Status" value={taskStatusLabel[task.status]} />
                <Detail label="Priority" value={taskPriorityLabel[task.priority]} />
                <Detail label="Assignee" value={task.assignee ?? "Unassigned"} />
                <Detail label="Due date" value={task.due ?? "Not set"} />
              </dl>

              {task.labels.length > 0 && (
                <section aria-label="Task labels" className="flex flex-wrap gap-2">
                  {task.labels.map((label) => (
                    <span
                      key={label.id}
                      className={`rounded-full px-3 py-1 text-xs font-bold ${taskLabelColorClass[label.color]}`}
                    >
                      {label.name}
                    </span>
                  ))}
                </section>
              )}

              <section aria-labelledby={`${headingId}-description`}>
                <h3
                  id={`${headingId}-description`}
                  className="font-display text-base font-bold"
                >
                  Description
                </h3>
                <p className="text-ink-soft mt-2 text-sm leading-relaxed whitespace-pre-wrap">
                  {task.description || "No description yet."}
                </p>
              </section>

              <section aria-labelledby={`${headingId}-comments`}>
                <h3
                  id={`${headingId}-comments`}
                  className="font-display text-base font-bold"
                >
                  Comments <span className="text-ink-soft">({task.comments.length})</span>
                </h3>
                <form ref={formRef} onSubmit={submitComment} className="mt-3 space-y-3">
                  <label htmlFor={`${headingId}-comment`} className="sr-only">
                    Write a comment
                  </label>
                  <textarea
                    id={`${headingId}-comment`}
                    name="body"
                    rows={3}
                    maxLength={2000}
                    required
                    placeholder="Add a comment…"
                    className="border-edge bg-surface text-ink focus:border-brand focus:ring-brand/20 w-full rounded-xl border-2 px-3 py-2 text-sm focus:ring-2 focus:outline-none"
                  />
                  {commentError && (
                    <p role="alert" className="text-sm font-semibold text-red-600">
                      {commentError}
                    </p>
                  )}
                  <button type="submit" disabled={pending} className="btn-brand">
                    {pending ? "Posting…" : "Post comment"}
                  </button>
                </form>
                <ol className="mt-5 space-y-3">
                  {task.comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="border-line bg-paper rounded-xl border p-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <span className="font-bold">{comment.authorName}</span>
                        <time className="text-ink-soft" dateTime={comment.createdAt}>
                          {new Date(comment.createdAt).toLocaleString()}
                        </time>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">
                        {comment.body}
                      </p>
                    </li>
                  ))}
                  {task.comments.length === 0 && (
                    <li className="text-ink-soft text-sm">No comments yet.</li>
                  )}
                </ol>
              </section>

              <section aria-labelledby={`${headingId}-activity`}>
                <h3
                  id={`${headingId}-activity`}
                  className="font-display text-base font-bold"
                >
                  Activity
                </h3>
                <ol className="mt-3 space-y-3">
                  {task.activity.map((entry) => (
                    <li key={entry.id} className="border-line flex gap-3 border-l-2 pl-3">
                      <div>
                        <p className="text-sm">
                          <span className="font-bold">{entry.actor}</span> {entry.action}
                          {entry.action === "commented" ? "" : ` “${entry.target}”`}
                        </p>
                        <time
                          className="text-ink-soft mt-1 block text-xs"
                          dateTime={entry.createdAt}
                        >
                          {new Date(entry.createdAt).toLocaleString()}
                        </time>
                      </div>
                    </li>
                  ))}
                  {task.activity.length === 0 && (
                    <li className="text-ink-soft text-sm">
                      Task activity will be recorded here from now on.
                    </li>
                  )}
                </ol>
              </section>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-soft text-xs font-bold uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-semibold">{value}</dd>
    </div>
  );
}
