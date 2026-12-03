# Project assistant

The project page combines local, rule-based helpers with Tavily web research. The local helpers do
not use a generative model and do not send project data outside TeamFlow.

## Local project tools

- **Meeting notes:** extracts lines containing common action words. Members can edit or remove drafts
  before adding them as tasks.
- **Task triage:** uses due dates to suggest urgency and workspace-wide open-task counts to suggest
  an owner. Suggestions never change tasks automatically.
- **Duplicate prompts:** compares task-title words and highlights likely overlaps for review.
- **Scope review prompts:** compares open task-title words with the project name and description.
  This is a keyword heuristic, not a scope decision.
- **Handoff brief:** summarizes the current project status, task completion, overdue items, and next
  open tasks.
- **Retrospective snapshot:** summarizes current task statuses and overdue work. It does not have
  historical cycle-time or decision data.

These are deliberately transparent heuristics. They should be treated as prompts for human review,
not as AI-generated conclusions.

## Tavily research

The research panel sends only the question entered by the member to Tavily. It shows Tavily's
generated answer and web sources. Do not enter confidential or personal information. Configure
`TAVILY_API_KEY` in the server environment to enable it.

Research is manual; it does not monitor dependencies on a schedule or modify project data.
