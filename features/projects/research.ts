"use server";

import { z } from "zod";

import type { ProjectResearchState } from "@/features/projects/research-types";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

const questionSchema = z
  .string()
  .trim()
  .min(8, "Enter a research question with at least 8 characters.")
  .max(300, "Keep your question under 300 characters.");

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => ["http:", "https:"].includes(new URL(value).protocol));

const tavilyResponseSchema = z.object({
  answer: z.string().nullable().optional(),
  results: z
    .array(
      z.object({
        title: z.string(),
        url: httpUrlSchema,
        content: z.string(),
      }),
    )
    .default([]),
});

export async function researchProject(
  workspaceSlug: string,
  projectSlug: string,
  _previousState: ProjectResearchState,
  formData: FormData,
): Promise<ProjectResearchState> {
  const access = await requireMember(workspaceSlug);
  const submittedQuestion = formData.get("question");
  const question = typeof submittedQuestion === "string" ? submittedQuestion.trim() : "";
  const parsedQuestion = questionSchema.safeParse(submittedQuestion);
  if (!parsedQuestion.success) {
    return {
      status: "error",
      question,
      message:
        parsedQuestion.error.issues[0]?.message ?? "Enter a valid research question.",
    };
  }

  const project = await db.project.findFirst({
    where: { workspaceId: access.workspace.id, slug: projectSlug },
    select: { id: true },
  });
  if (!project) {
    return {
      status: "error",
      question: parsedQuestion.data,
      message: "This project could not be found in this workspace.",
    };
  }

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      status: "error",
      question: parsedQuestion.data,
      message:
        "Project research is not configured. Add TAVILY_API_KEY to the server environment.",
    };
  }

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query: parsedQuestion.data,
        search_depth: "basic",
        include_answer: "advanced",
        max_results: 5,
        safe_search: true,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      console.error("[researchProject] Tavily request failed", response.status);
      return {
        status: "error",
        question: parsedQuestion.data,
        message: "Tavily could not complete the search. Please try again.",
      };
    }

    const payload = tavilyResponseSchema.safeParse(await response.json());
    if (!payload.success) {
      console.error("[researchProject] Unexpected Tavily response", payload.error.issues);
      return {
        status: "error",
        question: parsedQuestion.data,
        message: "Tavily returned an unexpected response. Please try again.",
      };
    }

    const sources = payload.data.results.slice(0, 5).map((result) => ({
      title: result.title,
      url: result.url,
      excerpt: result.content.slice(0, 360),
    }));
    const answer = payload.data.answer?.trim();
    if (!answer && sources.length === 0) {
      return {
        status: "error",
        question: parsedQuestion.data,
        message: "Tavily found no answer or sources for that question.",
      };
    }

    return {
      status: "success",
      question: parsedQuestion.data,
      answer: answer || undefined,
      sources,
    };
  } catch (error) {
    console.error("[researchProject] Tavily request failed", error);
    return {
      status: "error",
      question: parsedQuestion.data,
      message:
        error instanceof Error && error.name === "TimeoutError"
          ? "The research request timed out. Please try again."
          : "Could not reach Tavily. Check the server connection and try again.",
    };
  }
}
