"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { faPlus, faXmark } from "@fortawesome/free-solid-svg-icons";

import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { Icon } from "@/features/icons/Icon";
import { initialFormState } from "@/lib/form";
import { cn } from "@/lib/cn";
import { fieldClass } from "@/lib/ui";

import {
  buildHandoffBrief,
  buildRetrospective,
  findPossibleDuplicateTasks,
  findScopeReviewTasks,
  suggestTaskTriage,
} from "../assistant";
import { createTasksFromMeeting } from "../actions";
import type { ProjectDetail, TaskItem } from "../types";
import { ProjectResearchAssistant } from "./ProjectResearchAssistant";

const panels = [
  { id: "overview", label: "Overview" },
  { id: "meeting", label: "Meeting template" },
  { id: "triage", label: "Task triage" },
  { id: "checks", label: "Quality checks" },
  { id: "handoff", label: "Handoff & retro" },
  { id: "research", label: "Web research" },
] as const;

type PanelId = (typeof panels)[number]["id"];

interface MeetingActionItem {
  id: number;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  assigneeId: string;
  dueDate: string;
}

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
  members: { id: string; name: string; joined: boolean; openTasks: number }[];
  asOfDate: string;
}) {
  const [activePanel, setActivePanel] = useState<PanelId>("overview");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(asOfDate);
  const [agenda, setAgenda] = useState("");
  const [decisions, setDecisions] = useState("");
  const [blockers, setBlockers] = useState("");
  const nextActionItemId = useRef(1);
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>([
    { id: 0, title: "", priority: "MEDIUM", assigneeId: "", dueDate: "" },
  ]);
  const [createState, createAction] = useActionState(
    createTasksFromMeeting.bind(null, workspace, projectSlug),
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
  const actionItemsJson = JSON.stringify(
    actionItems.map(({ title, priority, assigneeId, dueDate }) => ({
      title,
      priority,
      assigneeId,
      dueDate,
    })),
  );
  const isCurrentActionState = createState.values?.actionItemsJson === actionItemsJson;
  const alreadyAdded = isCurrentActionState && createState.status === "success";

  function updateActionItem(
    id: number,
    field: keyof Omit<MeetingActionItem, "id">,
    value: string,
  ) {
    setActionItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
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
              Structure meeting outcomes, assign follow-ups, and prepare a handoff.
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
          <SummaryCard
            tone="lime"
            label="Open tasks"
            value={openTasks}
            detail="Still in progress"
          />
          <SummaryCard
            tone="amber"
            label="Review signals"
            value={duplicates.length + scopeReviews.length}
            detail={`${duplicates.length} possible duplicates · ${scopeReviews.length} scope prompts`}
          />
          <SummaryCard
            tone="brand"
            label="Unassigned"
            value={unassignedTasks}
            detail="Open tasks without an owner"
          />
        </div>

        <nav
          aria-label="Project assistant tools"
          className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
        >
          {panels.map((panel) => (
            <button
              key={panel.id}
              type="button"
              aria-pressed={activePanel === panel.id}
              onClick={() => setActivePanel(panel.id)}
              className={cn(
                "border-edge flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-colors sm:text-sm",
                activePanel === panel.id
                  ? "bg-brand/10 text-brand"
                  : "bg-surface text-ink-soft hover:bg-brand/10 hover:text-ink",
              )}
            >
              {panel.label}
              {panel.id === "triage" && triage.length > 0 && (
                <span className="bg-amber text-ink rounded-full px-2 py-0.5 text-xs">
                  {triage.length}
                </span>
              )}
              {panel.id === "checks" && duplicates.length + scopeReviews.length > 0 && (
                <span className="bg-amber text-ink rounded-full px-2 py-0.5 text-xs">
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
                  {actionItems.length > 0
                    ? "Prepare the meeting follow-ups"
                    : "Start with a meeting template"}
                </h3>
                <p className="text-ink-soft mt-2 text-sm">
                  Record the agenda and decisions, then enter action items with an owner
                  and due date.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePanel("meeting")}
                  className="border-edge hover:bg-lime mt-4 rounded-full border-2 px-4 py-2 text-sm font-bold"
                >
                  Open meeting template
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
                  Triage, duplicate, and scope checks are rule-based prompts. Meeting
                  action items are entered manually and only saved after submission.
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

          {activePanel === "meeting" && (
            <section aria-labelledby="assistant-meeting-title">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-brand text-[11px] font-extrabold tracking-[0.18em] uppercase">
                    Meeting workspace · 01
                  </p>
                  <h3
                    id="assistant-meeting-title"
                    className="font-display mt-1 text-2xl font-extrabold"
                  >
                    Meeting template
                  </h3>
                  <p className="text-ink-soft mt-1 max-w-2xl text-sm">
                    Capture the discussion, then enter each follow-up yourself. Only the
                    action items are saved as project tasks.
                  </p>
                </div>
                <span className="border-edge bg-surface rounded-full border-2 px-3 py-1 text-xs font-bold">
                  WORKING TEMPLATE
                </span>
              </div>

              <div className="grid auto-rows-fr gap-4 md:grid-cols-6">
                <div className="border-edge bg-brand/5 flex flex-col justify-between gap-5 rounded-3xl border-2 p-5 md:col-span-2">
                  <p className="text-brand text-[11px] font-extrabold tracking-[0.16em] uppercase">
                    01 · Meeting details
                  </p>
                  <label className="text-sm font-bold">
                    Meeting title
                    <input
                      value={meetingTitle}
                      onChange={(event) => setMeetingTitle(event.currentTarget.value)}
                      maxLength={120}
                      placeholder="Weekly project sync"
                      className={fieldClass}
                    />
                  </label>
                  <label className="text-sm font-bold">
                    Meeting date
                    <input
                      type="date"
                      value={meetingDate}
                      onChange={(event) => setMeetingDate(event.currentTarget.value)}
                      className={fieldClass}
                    />
                  </label>
                </div>
                <label className="border-edge bg-lime/20 flex flex-col gap-3 rounded-3xl border-2 p-5 md:col-span-4">
                  <span className="text-[11px] font-extrabold tracking-[0.16em] uppercase">
                    02 · Agenda
                  </span>
                  <textarea
                    value={agenda}
                    onChange={(event) => setAgenda(event.currentTarget.value)}
                    maxLength={5000}
                    rows={6}
                    placeholder="Topics to discuss"
                    className={cn(fieldClass, "h-full resize-y")}
                  />
                </label>
                <label className="border-edge bg-surface flex flex-col gap-3 rounded-3xl border-2 p-5 md:col-span-3">
                  <span className="text-[11px] font-extrabold tracking-[0.16em] uppercase">
                    03 · Decisions
                  </span>
                  <textarea
                    value={decisions}
                    onChange={(event) => setDecisions(event.currentTarget.value)}
                    maxLength={5000}
                    rows={4}
                    placeholder="What did the team decide?"
                    className={cn(fieldClass, "h-full resize-y")}
                  />
                </label>
                <label className="border-edge bg-amber/15 flex flex-col gap-3 rounded-3xl border-2 p-5 md:col-span-3">
                  <span className="text-[11px] font-extrabold tracking-[0.16em] uppercase">
                    04 · Blockers
                  </span>
                  <textarea
                    value={blockers}
                    onChange={(event) => setBlockers(event.currentTarget.value)}
                    maxLength={5000}
                    rows={4}
                    placeholder="What is blocked, and what is needed?"
                    className={cn(fieldClass, "h-full resize-y")}
                  />
                </label>
              </div>

              <form
                action={createAction}
                className="border-edge bg-signal/10 mt-4 rounded-3xl border-2 p-4 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="bg-brand grid size-11 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-white">
                      05
                    </span>
                    <div>
                      <h4 className="font-display text-lg font-extrabold">
                        Action items
                      </h4>
                      <p className="text-ink-soft mt-0.5 text-xs">
                        Add up to 20 tasks. Choose an owner, priority, and due date for
                        each.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={actionItems.length >= 20}
                    onClick={() => {
                      const id = nextActionItemId.current++;
                      setActionItems((current) => [
                        ...current,
                        {
                          id,
                          title: "",
                          priority: "MEDIUM",
                          assigneeId: "",
                          dueDate: "",
                        },
                      ]);
                    }}
                    className="border-edge bg-surface hover:bg-lime rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon icon={faPlus} className="size-3.5" />
                      Add action item
                    </span>
                  </button>
                </div>

                <input type="hidden" name="actionItemsJson" value={actionItemsJson} />

                <ol className="mt-4 space-y-3">
                  {actionItems.map((item, index) => (
                    <li
                      key={item.id}
                      className="border-edge bg-surface grid gap-3 rounded-2xl border-2 p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                    >
                      <label className="min-w-0 text-xs font-bold md:col-span-2 xl:col-span-1">
                        Task {index + 1}
                        <input
                          required
                          value={item.title}
                          onChange={(event) =>
                            updateActionItem(item.id, "title", event.currentTarget.value)
                          }
                          maxLength={120}
                          placeholder="Send the revised launch plan"
                          className={fieldClass}
                        />
                      </label>
                      <label className="min-w-0 text-xs font-bold">
                        Owner
                        <select
                          value={item.assigneeId}
                          onChange={(event) =>
                            updateActionItem(
                              item.id,
                              "assigneeId",
                              event.currentTarget.value,
                            )
                          }
                          className={fieldClass}
                        >
                          <option value="">Unassigned</option>
                          {members.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="min-w-0 text-xs font-bold">
                        Due date
                        <input
                          type="date"
                          value={item.dueDate}
                          onChange={(event) =>
                            updateActionItem(
                              item.id,
                              "dueDate",
                              event.currentTarget.value,
                            )
                          }
                          className={fieldClass}
                        />
                      </label>
                      <label className="min-w-0 text-xs font-bold">
                        Priority
                        <select
                          value={item.priority}
                          onChange={(event) =>
                            updateActionItem(
                              item.id,
                              "priority",
                              event.currentTarget.value,
                            )
                          }
                          className={fieldClass}
                        >
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={actionItems.length === 1}
                        onClick={() =>
                          setActionItems((current) =>
                            current.filter((actionItem) => actionItem.id !== item.id),
                          )
                        }
                        aria-label={`Remove action item ${index + 1}`}
                        className="border-edge hover:bg-amber self-end rounded-full border-2 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon icon={faXmark} className="size-3.5" />
                          Remove
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>

                {isCurrentActionState && <FormMessage state={createState} />}
                {!alreadyAdded && (
                  <div className="border-line mt-5 flex flex-wrap items-center justify-between gap-4 border-t-2 pt-5">
                    <p className="text-ink-soft max-w-md text-xs">
                      Submitting adds these rows to the project board as new To do tasks.
                    </p>
                    <SubmitButton pendingLabel="Adding action items...">
                      Add {actionItems.length} task{actionItems.length === 1 ? "" : "s"}{" "}
                      to board
                    </SubmitButton>
                  </div>
                )}
              </form>
              <p className="text-ink-soft mt-3 text-xs">
                Meeting title, date, agenda, decisions, and blockers are a working
                template and are not saved.
              </p>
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
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "lime" | "amber" | "brand";
}) {
  const isBrand = tone === "brand";
  return (
    <article
      className={cn(
        "border-edge rounded-2xl border-2 p-4 shadow-sm",
        tone === "lime" && "bg-lime text-ink",
        tone === "amber" && "bg-amber text-ink",
        isBrand && "bg-brand text-white",
      )}
    >
      <p
        className={cn(
          "text-xs font-bold tracking-wide uppercase",
          isBrand ? "text-white/75" : "text-ink-soft",
        )}
      >
        {label}
      </p>
      <p className="font-display mt-1 text-3xl font-extrabold">{value}</p>
      <p className={cn("mt-1 text-xs", isBrand ? "text-white/75" : "text-ink-soft")}>
        {detail}
      </p>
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
