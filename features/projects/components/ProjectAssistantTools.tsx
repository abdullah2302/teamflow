"use client";

import { useActionState, useMemo, useState, type FormEvent } from "react";

import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";
import { cn } from "@/lib/cn";
import { fieldClass } from "@/lib/ui";

import {
  buildHandoffBrief,
  buildRetrospective,
  extractActionItems,
  findPossibleDuplicateTasks,
  findScopeReviewTasks,
  suggestTaskTriage,
} from "../assistant";
import { createTasksFromDrafts } from "../actions";
import type { ProjectDetail, TaskItem } from "../types";
import { ProjectResearchAssistant } from "./ProjectResearchAssistant";

const panels = [
  { id: "overview", label: "Overview" },
  { id: "notes", label: "Meeting notes" },
  { id: "triage", label: "Task triage" },
  { id: "checks", label: "Quality checks" },
  { id: "handoff", label: "Handoff & retro" },
  { id: "research", label: "Web research" },
] as const;

type PanelId = (typeof panels)[number]["id"];

export function ProjectAssistantTools({
  workspace,
  projectSlug,
  project,
  tasks,
  members,
  asOfDate,
}: {
  workspace: string;
  projectSlug: string;
  project: ProjectDetail;
  tasks: TaskItem[];
  members: { name: string; joined: boolean; openTasks: number }[];
  asOfDate: string;
}) {
  const [activePanel, setActivePanel] = useState<PanelId>("overview");
  const [notes, setNotes] = useState("");
  const [drafts, setDrafts] = useState<string[]>([]);
  const [createState, createAction] = useActionState(
    createTasksFromDrafts.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const referenceDate = useMemo(() => new Date(`${asOfDate}T00:00:00.000Z`), [asOfDate]);
  const triage = useMemo(
    () => suggestTaskTriage(tasks, members, referenceDate),
    [members, referenceDate, tasks],
  );
  const duplicates = useMemo(() => findPossibleDuplicateTasks(tasks), [tasks]);
  const scopeReviews = useMemo(
    () => findScopeReviewTasks(project, tasks),
    [project, tasks],
  );
  const handoffBrief = useMemo(
    () => buildHandoffBrief(project, tasks, referenceDate),
    [project, referenceDate, tasks],
  );
  const retrospective = useMemo(
    () => buildRetrospective(tasks, referenceDate),
    [referenceDate, tasks],
  );
  const openTasks = tasks.filter((task) => task.status !== "DONE").length;
  const unassignedTasks = tasks.filter(
    (task) => task.status !== "DONE" && task.assignee === null,
  ).length;
  const draftJson = JSON.stringify(drafts);
  const isCurrentDraftState = createState.values?.draftsJson === draftJson;
  const alreadyAdded = isCurrentDraftState && createState.status === "success";

  function extractDrafts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDrafts(extractActionItems(notes));
  }

  return (
    <section className="sticker mt-8 max-w-5xl overflow-hidden">
      <header className="bg-brand border-line border-b-2 p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lime text-xs font-bold tracking-widest uppercase">
              Project toolkit
            </p>
            <h2 className="font-display mt-1 text-2xl font-extrabold sm:text-3xl">
              Project assistant
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-white/85">
              Turn notes into tasks, spot items to review, and prepare a handoff.
            </p>
          </div>
          <span className="border-lime text-lime rounded-full border-2 px-3 py-1 text-xs font-bold">
            HUMAN-REVIEWED
          </span>
        </div>
        <p className="mt-4 text-xs text-white/75">
          Internal suggestions use simple rules and stay in TeamFlow. Only the Web
          research tab sends your question to Tavily.
        </p>
      </header>

      <div className="p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryCard label="Open tasks" value={openTasks} detail="Still in progress" />
          <SummaryCard
            label="Review signals"
            value={duplicates.length + scopeReviews.length}
            detail={`${duplicates.length} possible duplicates · ${scopeReviews.length} scope prompts`}
          />
          <SummaryCard
            label="Unassigned"
            value={unassignedTasks}
            detail="Open tasks without an owner"
          />
        </div>

        <nav
          aria-label="Project assistant tools"
          className="border-line mt-6 flex gap-1 overflow-x-auto border-b-2"
        >
          {panels.map((panel) => (
            <button
              key={panel.id}
              type="button"
              aria-pressed={activePanel === panel.id}
              onClick={() => setActivePanel(panel.id)}
              className={cn(
                "shrink-0 rounded-t-lg border-x-2 border-t-2 px-4 py-2.5 text-sm font-bold transition-colors",
                activePanel === panel.id
                  ? "border-edge bg-surface text-ink -mb-0.5"
                  : "text-ink-soft hover:text-ink border-transparent",
              )}
            >
              {panel.label}
              {panel.id === "triage" && triage.length > 0 && (
                <span className="bg-amber text-ink ml-2 rounded-full px-2 py-0.5 text-xs">
                  {triage.length}
                </span>
              )}
              {panel.id === "checks" && duplicates.length + scopeReviews.length > 0 && (
                <span className="bg-amber text-ink ml-2 rounded-full px-2 py-0.5 text-xs">
                  {duplicates.length + scopeReviews.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="pt-5">
          {activePanel === "overview" && (
            <div className="grid gap-4 md:grid-cols-2">
              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <p className="text-brand text-xs font-bold tracking-widest uppercase">
                  Suggested next step
                </p>
                <h3 className="font-display mt-2 text-xl font-extrabold">
                  {drafts.length > 0
                    ? "Review your meeting-note drafts"
                    : "Start with meeting notes"}
                </h3>
                <p className="text-ink-soft mt-2 text-sm">
                  Extract action items, edit them, then choose which ones to add to the
                  board.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePanel("notes")}
                  className="border-edge hover:bg-lime mt-4 rounded-full border-2 px-4 py-2 text-sm font-bold"
                >
                  Open meeting notes
                </button>
              </article>
              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <p className="text-brand text-xs font-bold tracking-widest uppercase">
                  How this works
                </p>
                <h3 className="font-display mt-2 text-xl font-extrabold">
                  Suggestions, not automatic changes
                </h3>
                <p className="text-ink-soft mt-2 text-sm">
                  Triage, duplicate, and scope checks are rule-based prompts. Tasks are
                  only created after you review and submit drafts.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePanel("research")}
                  className="border-edge hover:bg-lime mt-4 rounded-full border-2 px-4 py-2 text-sm font-bold"
                >
                  Research with Tavily
                </button>
              </article>
            </div>
          )}

          {activePanel === "notes" && (
            <section aria-labelledby="assistant-notes-title">
              <div className="mb-4">
                <h3
                  id="assistant-notes-title"
                  className="font-display text-xl font-extrabold"
                >
                  Turn meeting notes into task drafts
                </h3>
                <p className="text-ink-soft mt-1 text-sm">
                  Use one action item per line. Review and edit drafts before adding them
                  to the board.
                </p>
              </div>
              <form onSubmit={extractDrafts} className="space-y-3">
                <label htmlFor="meeting-notes" className="text-sm font-bold">
                  Meeting notes
                </label>
                <textarea
                  id="meeting-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.currentTarget.value)}
                  maxLength={10_000}
                  rows={5}
                  className={fieldClass}
                  placeholder={
                    "- Review the onboarding flow\n- Send the revised launch date"
                  }
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-ink-soft text-xs">
                    {notes.length}/10,000 characters
                  </p>
                  <button type="submit" className="btn-brand">
                    Extract task drafts
                  </button>
                </div>
              </form>

              {drafts.length > 0 ? (
                <div className="border-line mt-5 border-t-2 pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-bold">Review drafts</h4>
                    <span className="text-ink-soft text-xs">
                      {drafts.length} task{drafts.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {drafts.map((draft, index) => (
                      <li key={`${index}-${draft}`} className="flex items-center gap-2">
                        <input
                          aria-label={`Edit task draft ${index + 1}`}
                          value={draft}
                          maxLength={120}
                          onChange={(event) => {
                            const { value } = event.currentTarget;
                            setDrafts((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index ? value : item,
                              ),
                            );
                          }}
                          className={fieldClass}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((current) =>
                              current.filter((_, itemIndex) => itemIndex !== index),
                            )
                          }
                          className="hover:bg-amber shrink-0 rounded-full border-2 px-3 py-2 text-sm font-bold"
                          aria-label={`Remove task draft ${index + 1}`}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                  {isCurrentDraftState && <FormMessage state={createState} />}
                  {!alreadyAdded && (
                    <form action={createAction} className="mt-4">
                      <input type="hidden" name="draftsJson" value={draftJson} />
                      <SubmitButton pendingLabel="Adding tasks...">
                        Add {drafts.length} task{drafts.length === 1 ? "" : "s"}
                      </SubmitButton>
                    </form>
                  )}
                </div>
              ) : (
                <div className="border-edge bg-surface text-ink-soft mt-5 rounded-xl border-2 border-dashed p-4 text-sm">
                  Extracted task drafts will appear here. Bullets with action words such
                  as “review,” “send,” or “build” work best.
                </div>
              )}
            </section>
          )}

          {activePanel === "triage" && (
            <section aria-labelledby="assistant-triage-title">
              <div className="mb-4">
                <h3
                  id="assistant-triage-title"
                  className="font-display text-xl font-extrabold"
                >
                  Task triage suggestions
                </h3>
                <p className="text-ink-soft mt-1 text-sm">
                  Due dates suggest priority. Unassigned tasks are matched to the joined
                  teammate with the fewest open tasks across this workspace.
                </p>
              </div>
              {triage.length > 0 ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {triage.map(({ task, priority, owner }) => (
                    <li
                      key={task.id}
                      className="border-edge bg-surface rounded-xl border-2 p-4"
                    >
                      <p className="font-bold">{task.title}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {priority ? (
                          <span className="bg-amber text-ink rounded-full px-3 py-1 text-xs font-bold">
                            Consider {priority.toLowerCase()}
                          </span>
                        ) : (
                          <span className="border-edge rounded-full border px-3 py-1 text-xs font-bold">
                            Priority looks fine
                          </span>
                        )}
                        {owner && (
                          <span className="bg-lime text-ink rounded-full px-3 py-1 text-xs font-bold">
                            Suggest {owner}
                          </span>
                        )}
                      </div>
                      <p className="text-ink-soft mt-2 text-xs">
                        {task.due ? `Due ${task.due}` : "No due date"}
                        {task.assignee
                          ? ` · Assigned to ${task.assignee}`
                          : " · Unassigned"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState message="No triage suggestions right now." />
              )}
            </section>
          )}

          {activePanel === "checks" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-lg font-extrabold">
                    Possible duplicates
                  </h3>
                  <CountBadge count={duplicates.length} />
                </div>
                <p className="text-ink-soft mt-1 text-sm">
                  Similar task titles worth comparing.
                </p>
                {duplicates.length > 0 ? (
                  <ul className="mt-4 space-y-3">
                    {duplicates.map(({ first, second }) => (
                      <li
                        key={`${first.id}-${second.id}`}
                        className="border-line border-t-2 pt-3 text-sm"
                      >
                        <p className="font-semibold">{first.title}</p>
                        <p className="text-ink-soft mt-1">may overlap with</p>
                        <p className="font-semibold">{second.title}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-soft mt-4 text-sm">
                    No likely duplicates found.
                  </p>
                )}
              </article>

              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-lg font-extrabold">Scope review</h3>
                  <CountBadge count={scopeReviews.length} />
                </div>
                <p className="text-ink-soft mt-1 text-sm">
                  Open tasks with few keywords in common with the project brief. Review
                  manually; this is not a scope decision.
                </p>
                {scopeReviews.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {scopeReviews.slice(0, 8).map((task) => (
                      <li
                        key={task.id}
                        className="border-line flex items-center gap-2 border-t-2 pt-2 text-sm"
                      >
                        <span className="bg-amber size-2 shrink-0 rounded-full" />
                        {task.title}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-soft mt-4 text-sm">
                    No scope review prompts found.
                  </p>
                )}
              </article>
            </div>
          )}

          {activePanel === "handoff" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <p className="text-brand text-xs font-bold tracking-widest uppercase">
                  Ready to share
                </p>
                <h3 className="font-display mt-1 text-xl font-extrabold">
                  Handoff brief
                </h3>
                <pre className="text-ink-soft mt-4 font-sans text-sm leading-6 whitespace-pre-wrap">
                  {handoffBrief}
                </pre>
              </article>
              <article className="border-edge bg-surface rounded-xl border-2 p-5">
                <p className="text-brand text-xs font-bold tracking-widest uppercase">
                  Current snapshot
                </p>
                <h3 className="font-display mt-1 text-xl font-extrabold">
                  Retrospective
                </h3>
                <p className="text-ink-soft mt-4 text-sm leading-6">{retrospective}</p>
                <p className="border-line text-ink-soft mt-4 border-t-2 pt-3 text-xs">
                  Based on current task statuses and due dates; historical cycle times are
                  not available.
                </p>
              </article>
            </div>
          )}

          {activePanel === "research" && (
            <ProjectResearchAssistant workspace={workspace} projectSlug={projectSlug} />
          )}
        </div>
      </div>
    </section>
  );
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <article className="border-edge bg-surface rounded-xl border-2 p-4">
      <p className="text-ink-soft text-xs font-bold tracking-wide uppercase">{label}</p>
      <p className="font-display mt-1 text-3xl font-extrabold">{value}</p>
      <p className="text-ink-soft mt-1 text-xs">{detail}</p>
    </article>
  );
}

function CountBadge({ count }: { count: number }) {
  return (
    <span className="bg-amber text-ink min-w-8 rounded-full px-2.5 py-1 text-center text-xs font-extrabold">
      {count}
    </span>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <p className="border-edge bg-surface text-ink-soft rounded-xl border-2 border-dashed p-5 text-sm">
      {message}
    </p>
  );
}
