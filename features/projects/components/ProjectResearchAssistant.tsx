"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { fieldClass } from "@/lib/ui";

import { initialProjectResearchState } from "../research-types";
import { researchProject } from "../research";

export function ProjectResearchAssistant({
  workspace,
  projectSlug,
}: {
  workspace: string;
  projectSlug: string;
}) {
  const [question, setQuestion] = useState("");
  const [state, formAction] = useActionState(
    researchProject.bind(null, workspace, projectSlug),
    initialProjectResearchState,
  );
  const isCurrentResponse = state.question === question.trim();

  return (
    <div>
      <h3 className="font-display text-xl font-extrabold">Research with Tavily</h3>
      <p className="text-ink-soft mt-1 text-sm">
        Ask a question to get a Tavily-generated answer with links to web sources.
      </p>

      <form action={formAction} className="mt-4 space-y-3">
        <label htmlFor="research-question" className="text-sm font-bold">
          What would you like to research?
        </label>
        <textarea
          id="research-question"
          name="question"
          value={question}
          onChange={(event) => setQuestion(event.currentTarget.value)}
          maxLength={300}
          minLength={8}
          required
          rows={3}
          placeholder="What are common launch risks for a project like this?"
          className={fieldClass}
        />
        <p className="text-ink-soft text-xs">
          Your question is sent to Tavily for web search. Do not include confidential or
          personal information.
        </p>
        <SubmitButton pendingLabel="Researching...">Research</SubmitButton>
      </form>

      {isCurrentResponse && state.status === "error" && (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-500">
          {state.message}
        </p>
      )}

      {isCurrentResponse && state.status === "success" && (
        <div className="border-line mt-6 space-y-5 border-t-2 pt-5" aria-live="polite">
          <div>
            <h3 className="font-bold">Research answer</h3>
            {state.answer ? (
              <p className="text-ink-soft mt-2 text-sm whitespace-pre-wrap">
                {state.answer}
              </p>
            ) : (
              <p className="text-ink-soft mt-2 text-sm">
                Tavily did not return an AI summary. Review the sourced results below.
              </p>
            )}
          </div>

          {state.sources && state.sources.length > 0 && (
            <div>
              <h3 className="font-bold">Sources</h3>
              <ul className="mt-2 space-y-3">
                {state.sources.map((source) => (
                  <li key={source.url} className="border-edge rounded-xl border-2 p-3">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline"
                    >
                      {source.title || source.url}
                    </a>
                    <p className="text-ink-soft mt-1 text-sm">{source.excerpt}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-ink-soft text-xs">
            Verify important details against the linked sources before acting on them.
          </p>
        </div>
      )}
    </div>
  );
}
