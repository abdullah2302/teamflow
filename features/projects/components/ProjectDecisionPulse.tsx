"use client";

import { useActionState, useTransition } from "react";
import { faTrashCan } from "@fortawesome/free-solid-svg-icons";

import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { Icon } from "@/features/icons/Icon";
import { TextAreaField, TextField } from "@/features/forms/components/Fields";
import { initialFormState } from "@/lib/form";
import { fieldClass } from "@/lib/ui";

import {
  createProjectDecision,
  deleteProjectDecision,
  saveWeeklyProjectPulse,
  updateProjectDecision,
  updateProjectPulse,
} from "../collaboration-actions";
import type { ProjectDecision, ProjectPulse } from "../types";
import { pushToast } from "./toast";

interface ProjectDecisionPulseProps {
  workspace: string;
  projectSlug: string;
  decisions: ProjectDecision[];
  pulses: ProjectPulse[];
  currentWeekStart: string;
  currentUserId: string;
  canManage: boolean;
}

export function ProjectDecisionPulse({
  workspace,
  projectSlug,
  decisions,
  pulses,
  currentWeekStart,
  currentUserId,
  canManage,
}: ProjectDecisionPulseProps) {
  const [decisionState, createDecision] = useActionState(
    createProjectDecision.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const [pulseState, savePulse] = useActionState(
    saveWeeklyProjectPulse.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const [deletePending, startDelete] = useTransition();
  const currentPulse = pulses.find((pulse) => pulse.weekStart === currentWeekStart);
  const previousPulses = pulses.filter((pulse) => pulse.weekStart !== currentWeekStart);
  const canEditPulse =
    !currentPulse || canManage || currentPulse.authorUserId === currentUserId;

  function removeDecision(decision: ProjectDecision) {
    if (!window.confirm(`Delete the decision "${decision.title}"?`)) return;
    startDelete(async () => {
      try {
        const result = await deleteProjectDecision(workspace, projectSlug, decision.id);
        if (!result.ok) pushToast(result.error);
      } catch (error) {
        console.error("[ProjectDecisionPulse] delete decision failed", error);
        pushToast("Could not delete the decision. Please try again.");
      }
    });
  }

  return (
    <div className="mt-8 grid items-start gap-6 xl:grid-cols-2">
      <section
        aria-labelledby="project-decisions-title"
        className="border-line bg-surface rounded-2xl border p-5 sm:p-6"
      >
        <p className="text-brand text-xs font-bold tracking-widest uppercase">
          Project record
        </p>
        <h2
          id="project-decisions-title"
          className="font-display mt-1 text-2xl font-extrabold"
        >
          Decision Log
        </h2>
        <p className="text-ink-soft mt-1 text-sm">
          Keep important choices and their context easy to find.
        </p>

        <form
          action={createDecision}
          className="border-line mt-5 space-y-3 border-b pb-5"
        >
          <TextField
            label="Decision"
            name="title"
            required
            placeholder="e.g. Launch with email sign-in first"
            defaultValue={
              decisionState.status === "error" ? decisionState.values?.title : undefined
            }
            error={decisionState.errors?.title}
          />
          <TextAreaField
            label="Why was this chosen?"
            name="rationale"
            rows={3}
            required
            defaultValue={
              decisionState.status === "error"
                ? decisionState.values?.rationale
                : undefined
            }
            error={decisionState.errors?.rationale}
          />
          <FormMessage state={decisionState} />
          <SubmitButton pendingLabel="Recording...">Record decision</SubmitButton>
        </form>

        <ul className="mt-5 space-y-3">
          {decisions.map((decision) => {
            const canEdit = canManage || decision.authorUserId === currentUserId;
            return (
              <li key={decision.id} className="border-line rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-bold">{decision.title}</h3>
                  <span className="text-ink-soft text-xs">
                    {formatTimestamp(decision.createdAt)}
                  </span>
                </div>
                <p className="text-ink-soft mt-2 text-sm leading-relaxed">
                  {decision.rationale}
                </p>
                <p className="text-ink-soft mt-3 text-xs">
                  Recorded by {decision.authorName}
                </p>
                {canEdit && (
                  <details className="mt-3">
                    <summary className="text-brand cursor-pointer text-sm font-bold">
                      Edit decision
                    </summary>
                    <EditDecisionForm
                      workspace={workspace}
                      projectSlug={projectSlug}
                      decision={decision}
                    />
                    <button
                      type="button"
                      disabled={deletePending}
                      onClick={() => removeDecision(decision)}
                      className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-red-600 disabled:opacity-50"
                    >
                      <Icon icon={faTrashCan} className="size-3.5" />
                      Delete decision
                    </button>
                  </details>
                )}
              </li>
            );
          })}
          {decisions.length === 0 && (
            <li className="text-ink-soft rounded-xl border border-dashed p-4 text-sm">
              No decisions recorded yet.
            </li>
          )}
        </ul>
      </section>

      <section
        aria-labelledby="project-pulse-title"
        className="border-line bg-surface rounded-2xl border p-5 sm:p-6"
      >
        <p className="text-brand text-xs font-bold tracking-widest uppercase">
          Team check-in
        </p>
        <h2
          id="project-pulse-title"
          className="font-display mt-1 text-2xl font-extrabold"
        >
          Weekly Project Pulse
        </h2>
        <p className="text-ink-soft mt-1 text-sm">
          Share progress, risks, and the next focus for the week of{" "}
          {formatDate(currentWeekStart)}.
        </p>

        {canEditPulse ? (
          <form action={savePulse} className="mt-5 space-y-3">
            {currentPulse && (
              <p className="text-ink-soft text-xs">
                Posted by {currentPulse.authorName}
                {" · "}
                updated {formatTimestamp(currentPulse.updatedAt)}
              </p>
            )}
            <TextAreaField
              label="Wins and progress"
              name="wins"
              rows={3}
              required
              defaultValue={
                pulseState.status === "error"
                  ? pulseState.values?.wins
                  : currentPulse?.wins
              }
              error={pulseState.errors?.wins}
            />
            <TextAreaField
              label="Risks or blockers"
              name="risks"
              rows={2}
              defaultValue={
                pulseState.status === "error"
                  ? pulseState.values?.risks
                  : currentPulse?.risks
              }
              error={pulseState.errors?.risks}
            />
            <TextAreaField
              label="Next week's focus"
              name="focus"
              rows={3}
              required
              defaultValue={
                pulseState.status === "error"
                  ? pulseState.values?.focus
                  : currentPulse?.focus
              }
              error={pulseState.errors?.focus}
            />
            <FormMessage state={pulseState} />
            <SubmitButton pendingLabel="Saving...">
              {currentPulse ? "Update this week's pulse" : "Post this week's pulse"}
            </SubmitButton>
          </form>
        ) : (
          currentPulse && (
            <article className="border-line mt-5 rounded-xl border p-4">
              <p className="text-ink-soft text-xs">
                Posted by {currentPulse.authorName}
                {" · "}
                updated {formatTimestamp(currentPulse.updatedAt)}
              </p>
              <PulseContent pulse={currentPulse} />
              <p className="text-ink-soft mt-3 text-xs">
                Only the author or a workspace admin can edit this week&apos;s update.
              </p>
            </article>
          )
        )}

        <div className="mt-6">
          <h3 className="font-display text-lg font-bold">Past updates</h3>
          <ul className="mt-3 space-y-3">
            {previousPulses.map((pulse) => (
              <li key={pulse.id} className="border-line rounded-xl border p-4">
                <p className="text-ink-soft text-xs">
                  Week of {formatDate(pulse.weekStart)} · {pulse.authorName}
                </p>
                <PulseContent pulse={pulse} />
                {(canManage || pulse.authorUserId === currentUserId) && (
                  <details className="mt-3">
                    <summary className="text-brand cursor-pointer text-sm font-bold">
                      Edit update
                    </summary>
                    <EditHistoricalPulseForm
                      workspace={workspace}
                      projectSlug={projectSlug}
                      pulse={pulse}
                    />
                  </details>
                )}
              </li>
            ))}
            {previousPulses.length === 0 && (
              <li className="text-ink-soft text-sm">No earlier weekly updates.</li>
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}

function EditHistoricalPulseForm({
  workspace,
  projectSlug,
  pulse,
}: {
  workspace: string;
  projectSlug: string;
  pulse: ProjectPulse;
}) {
  const [state, formAction] = useActionState(
    updateProjectPulse.bind(null, workspace, projectSlug, pulse.id),
    initialFormState,
  );
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} className="mt-3 space-y-3">
      <TextAreaField
        id={`pulse-wins-${pulse.id}`}
        label="Wins and progress"
        name="wins"
        rows={3}
        required
        defaultValue={values?.wins ?? pulse.wins}
        error={state.errors?.wins}
      />
      <TextAreaField
        id={`pulse-risks-${pulse.id}`}
        label="Risks or blockers"
        name="risks"
        rows={2}
        defaultValue={values?.risks ?? pulse.risks}
        error={state.errors?.risks}
      />
      <TextAreaField
        id={`pulse-focus-${pulse.id}`}
        label="Next week's focus"
        name="focus"
        rows={3}
        required
        defaultValue={values?.focus ?? pulse.focus}
        error={state.errors?.focus}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving...">Save update</SubmitButton>
    </form>
  );
}

function EditDecisionForm({
  workspace,
  projectSlug,
  decision,
}: {
  workspace: string;
  projectSlug: string;
  decision: ProjectDecision;
}) {
  const [state, formAction] = useActionState(
    updateProjectDecision.bind(null, workspace, projectSlug, decision.id),
    initialFormState,
  );
  const values = state.status === "error" ? state.values : undefined;
  const titleId = `decision-title-${decision.id}`;
  const rationaleId = `decision-rationale-${decision.id}`;

  return (
    <form action={formAction} className="mt-3 space-y-3">
      <div>
        <label htmlFor={titleId} className="text-sm font-bold">
          Decision
        </label>
        <input
          id={titleId}
          name="title"
          required
          maxLength={160}
          defaultValue={values?.title ?? decision.title}
          className={fieldClass}
          aria-invalid={state.errors?.title ? true : undefined}
        />
        {state.errors?.title && (
          <p role="alert" className="mt-1 text-sm font-semibold text-red-500">
            {state.errors.title}
          </p>
        )}
      </div>
      <div>
        <label htmlFor={rationaleId} className="text-sm font-bold">
          Why was this chosen?
        </label>
        <textarea
          id={rationaleId}
          name="rationale"
          required
          rows={3}
          maxLength={4000}
          defaultValue={values?.rationale ?? decision.rationale}
          className={fieldClass}
          aria-invalid={state.errors?.rationale ? true : undefined}
        />
        {state.errors?.rationale && (
          <p role="alert" className="mt-1 text-sm font-semibold text-red-500">
            {state.errors.rationale}
          </p>
        )}
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving...">Save changes</SubmitButton>
    </form>
  );
}

function PulseContent({ pulse }: { pulse: ProjectPulse }) {
  return (
    <dl className="mt-3 space-y-3 text-sm">
      <div>
        <dt className="font-bold">Wins and progress</dt>
        <dd className="text-ink-soft mt-1 whitespace-pre-wrap">{pulse.wins}</dd>
      </div>
      {pulse.risks && (
        <div>
          <dt className="font-bold">Risks or blockers</dt>
          <dd className="text-ink-soft mt-1 whitespace-pre-wrap">{pulse.risks}</dd>
        </div>
      )}
      <div>
        <dt className="font-bold">Next week focus</dt>
        <dd className="text-ink-soft mt-1 whitespace-pre-wrap">{pulse.focus}</dd>
      </div>
    </dl>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
