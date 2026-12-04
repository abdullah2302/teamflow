# Project assistant

The project page combines local, rule-based helpers with Tavily web research. The local helpers do
not use a generative model and do not send project data outside TeamFlow.

## Local project tools

- **Meeting template:** provides fields for the title, date, agenda, decisions, and blockers. Members
  manually add action-item rows with a task title, owner, due date, and priority, then submit those
  rows to create project tasks. Meeting template text is not stored; only created tasks are saved.
- **Task triage:** uses due dates to suggest urgency and workspace-wide open-task counts to suggest
  an owner. Suggestions never change tasks automatically.
- **Duplicate prompts:** compares task-title words and highlights likely overlaps for review.
- **Scope review prompts:** compares open task-title words with the project name and description.
  This is a keyword heuristic, not a scope decision.
- **Handoff brief:** summarizes the current project status, task completion, overdue items, and next
  open tasks.
- **Retrospective snapshot:** summarizes current task statuses and overdue work. It does not have
  historical cycle-time or decision data.

The local tools use explicit rules or manual input. They should be treated as prompts for human
review, not as AI-generated conclusions.

## Tavily research

The research panel sends only the question entered by the member to Tavily. It shows Tavily's
generated answer and web sources. Do not enter confidential or personal information. Configure
`TAVILY_API_KEY` in the server environment to enable it.

Research is manual; it does not monitor dependencies on a schedule or modify project data.
