# TeamFlow QA Test Plan

This plan covers the user-facing application from authentication through workspace
management, projects, tasks, meeting follow-ups, and public pages. Run browser checks
against a dedicated staging environment with test accounts and disposable data; never
use production accounts or customer data.

## Test setup

- Use separate accounts for a workspace admin, a regular member, an invited user, and
  an unauthenticated browser session.
- Prepare one workspace with at least two projects, two joined members, one pending
  invitation, tasks in every status, one overdue task, one task without a due date,
  comments, activity, and two labels.
- Keep a second workspace available to verify that workspace data and permissions do
  not leak between teams.
- Configure the staging database, Supabase auth callbacks, and email delivery/test
  inbox before testing account creation, invitations, and password reset.
- Record environment, browser/device, account role, steps, expected result, actual
  result, and a screenshot or trace for each failure.

## Automated tests

Run `npm test` for deterministic tests that do not require a live database or auth
provider. Run `npm run typecheck`, `npm run lint`, and `npm run build` for static,
lint, and production-build checks.

Current automated coverage exercises:

- Authentication input validation and password confirmation.
- Workspace creation and member invitation input validation.
- Workspace navigation links and active-section matching.
- Project/task schema validation, including meeting action-item limits and task labels.
- Task filters, dependency-cycle detedddte/relative-time formatting.

Database writes, authorization behavior, email delivery, and browser interactions remain
staging QA cases below; the unit suite does not claim to exercise those external
systems.

## Browser and workflow cases

For each case, mark **Pass**, **Fail**, or **Blocked** and note evidence.

### A. Public pages and navigation

| ID     | Steps                                                                                       | Expected result                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| PUB-01 | Open the marketing home page; use the logo, primary calls to action, and footer links.      | Pages load, links lead to the intended routes, and no console/runtime error appears.                                 |
| PUB-02 | Open About, Pricing, Contact, Blog, and a blog article.                                     | Content renders; navigation and article links work; unknown article slugs show the not-found state.                  |
| PUB-03 | Open the public projects index and a public project page.                                   | Only public projects are listed; project details and public task statuses render without private workspace controls. |
| NAV-01 | Sign in and inspect desktop navigation. Open Overview, Projects, Tasks, Team, and Settings. | Each link opens the correct workspace route and the current section is visibly active.                               |
| NAV-02 | Repeat navigation on a narrow/mobile viewport.                                              | Bottom navigation is visible, all five sections are usable, and content is not obscured.                             |
| NAV-03 | Use workspace switcher and breadcrumbs from nested pages.                                   | Selected workspace and breadcrumb targets are correct; switching workspace changes all scoped navigation.            |

### B. Authentication and account lifecycle

| ID      | Steps                                                                                                            | Expected result                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| AUTH-01 | Sign up with valid details, then try blank/short name, malformed email, short password, and over-limit password. | Valid details create/sign in the account; invalid values show field-level feedback without creating an account. |
| AUTH-02 | Sign in with valid credentials, wrong password, malformed email, and blank password.                             | Valid credentials open the app; invalid credentials remain on the form with a safe error message.               |
| AUTH-03 | Request password reset for a registered address and use the email link.                                          | Reset email arrives in the test inbox, link opens the app, matching valid passwords reset successfully.         |
| AUTH-04 | Try mismatching/short reset passwords and an expired or reused reset link.                                       | Invalid inputs are rejected; expired/reused links fail safely and do not authenticate the user.                 |
| AUTH-05 | Sign out, then use browser back and directly open a protected route.                                             | Protected content remains inaccessible until signing in again.                                                  |
| AUTH-06 | Open protected routes while signed out and follow the sign-in flow.                                              | User is redirected to authentication and returned to an allowed destination after success.                      |

### C. Workspace and membership

| ID    | Steps                                                                                                                        | Expected result                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| WS-01 | Create a workspace with valid, blank, too-short, and too-long names.                                                         | Valid workspace is created and appears in the workspace list; invalid names show validation feedback.                          |
| WS-02 | Rename workspace and refresh the page.                                                                                       | New name persists and appears in the shell, switcher, and relevant workspace pages.                                            |
| WS-03 | Invite a new email as Member and Admin; inspect the test inbox and accept an invitation.                                     | Invitation email/link works, invitee joins the correct workspace with selected role, and invitation is no longer pending.      |
| WS-04 | Invite malformed email, duplicate existing member, duplicate pending invite, and an email already used in another workspace. | Invalid/duplicate cases receive clear feedback and do not create unintended membership.                                        |
| WS-05 | Admin edits a member and removes a disposable member.                                                                        | Changes persist, counts update, and removed user loses access to workspace routes.                                             |
| WS-06 | Regular member opens admin-only member management or audit actions directly.                                                 | Restricted controls/actions are denied server-side, not merely hidden in the UI.                                               |
| WS-07 | Switch between two workspaces and inspect projects, team, activity, notifications, and settings.                             | Data and actions remain scoped to the selected workspace.                                                                      |
| WS-08 | As owner, delete a disposable workspace after typing its exact name; repeat as an admin/member and with a wrong name.        | Only the owner with exact confirmation can delete; workspace data and its audit history are removed, personal account remains. |

### D. Projects

| ID       | Steps                                                                                                 | Expected result                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| PROJ-01  | Open Projects and create a project with name, description, owner, status, due date, and visibility.   | Project appears in the list and dashboard; saved values are correct.                             |
| PROJ-02  | Submit blank/short/long name, over-limit description, invalid date, and missing owner.                | Form rejects invalid values with useful field errors and creates no project.                     |
| PROJ-03  | Edit project details and refresh.                                                                     | Updated values persist; unrelated projects remain unchanged.                                     |
| PROJ-04  | Open a project; inspect summary, task counts, activity, and project navigation.                       | Project-specific data matches saved tasks and does not include another project's data.           |
| PROJ-05  | Open project activity and create/edit/delete tasks.                                                   | Activity entries show the expected actor/action/target; unrelated project activity is unchanged. |
| PROJ-06  | Delete a disposable project and verify list, workspace counts, and public index.                      | Project is removed according to confirmation and no stale link or orphan task is exposed.        |
| PROJ-07  | Create projects with similar names and reserved/demo slugs.                                           | Slugs remain unique; reserved route names do not collide with demo/error routes.                 |
| DEC-01   | Open the project's Decisions & weekly pulse route, record a decision, then refresh.                   | Decision persists with author/date and is visible only in its project.                           |
| DEC-02   | Edit a decision as its author, then sign in as another member and as an admin.                        | Author and admin can edit; another member cannot edit or delete it.                              |
| DEC-03   | Delete a decision as its author or admin and try deleting another author's decision as a member.      | Authorized deletion removes the entry; unauthorized deletion is rejected server-side.            |
| DEC-04   | Submit a decision ID from another project/workspace through a controlled staging request.             | The operation is rejected and the other project's decision remains unchanged.                    |
| PULSE-01 | Open the project's Decisions & weekly pulse route; post wins, risks, and next focus; reload.          | One pulse is saved for the current UTC week with author and timestamp.                           |
| PULSE-02 | Try posting another pulse in the same week as another member, then edit as the original author/admin. | No second pulse is created; only its author or an admin can edit the shared update.              |
| PULSE-03 | Edit a previous week's pulse as its author, an admin, and another member.                             | Author/admin edits persist; another member is denied; history stays ordered by week.             |
| PULSE-04 | Check the weekly label around Sunday/Monday UTC and across a year boundary.                           | The week starts Monday UTC and exactly one update is allowed per project/week.                   |

### E. Tasks, boards, labels, and collaboration

| ID      | Steps                                                                                                                     | Expected result                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| TASK-01 | Create a task with title, description, priority, assignee, due date, dependency, and labels.                              | Task appears in To do with all submitted details and relationships.                                                   |
| TASK-02 | Try invalid/empty title, oversized description, invalid date, duplicate dependency/label, and more than 20 labels.        | Validation blocks the save; previously entered values remain available for correction.                                |
| TASK-03 | Edit task fields and change selected labels/dependencies, then save and reopen.                                           | Changes persist; deselected labels/dependencies are removed; unrelated values are preserved.                          |
| TASK-04 | Move a task through To do, In progress, Review, and Done using drag/drop and arrow controls.                              | Status and board ordering persist after refresh; move failure restores the original position and shows an error.      |
| TASK-05 | Reorder tasks within a column and move across columns.                                                                    | Order persists and each task appears exactly once in the correct column.                                              |
| TASK-06 | Apply search, status, priority, assignee, due-date, and label filters individually and together; clear filters.           | Results match every active criterion; clearing restores all tasks; drag/drop is disabled while filtering.             |
| TASK-07 | Open task details; add valid, blank, and oversized comments.                                                              | Details show description, labels, dependencies, comments, and task activity; invalid comments are rejected.           |
| TASK-08 | Create, edit, and delete a workspace label; inspect tasks in multiple projects.                                           | Labels are reusable across projects; assignment/filter/card display update; deleting a label removes its assignments. |
| TASK-09 | Use an invalid task ID, cross-workspace label/member ID, and cross-project dependency ID in a controlled staging request. | Server actions reject the request and do not change another workspace/project's data.                                 |
| TASK-10 | Delete a disposable task with comments, labels, and dependencies.                                                         | Task and dependent records follow configured cascade behavior; remaining tasks render correctly.                      |

### F. Meeting template and project assistant

TeamFlow currently provides a **meeting template that turns follow-up action items into
tasks**. It does not currently store meeting records, calendars, attendees, or minutes.

| ID      | Steps                                                                                                                       | Expected result                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| MEET-01 | Open the project assistant's Meeting template and add one or more follow-ups.                                               | Form accepts valid title, assignee, due date, and priority inputs.                                                    |
| MEET-02 | Submit one item, multiple items, no items, 21 items, a short/long title, invalid date, and a member from another workspace. | Valid items are created in To do; invalid submissions create none and show an actionable error.                       |
| MEET-03 | Assign follow-ups to joined workspace members.                                                                              | Tasks are assigned correctly; task-created activity and assignment notifications are recorded.                        |
| MEET-04 | Submit the same template twice intentionally.                                                                               | Each submission creates only its requested items; no unexpected duplicate creation occurs within a single submission. |
| ASST-01 | Review duplicate-task suggestions with near-duplicate and unrelated titles.                                                 | Likely duplicates are ranked and unrelated titles are not suggested.                                                  |
| ASST-02 | Review scope suggestions for open, completed, and unrelated tasks.                                                          | Only eligible open tasks outside project scope are suggested.                                                         |
| ASST-03 | Generate handoff and retrospective summaries with completed, overdue, and upcoming tasks.                                   | Counts, completion percentage, owner, due date, overdue list, and next tasks match board data.                        |
| ASST-04 | Use assistant tools on an empty project and a fully completed project.                                                      | Empty-state and no-open-task messages are sensible; no runtime error occurs.                                          |

### G. Notifications, activity, settings, and reliability

| ID       | Steps                                                                    | Expected result                                                                                           |
| -------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| NOTIF-01 | Assign a task to another member and open their notification inbox.       | Assignment notification is visible with correct task/project/workspace context.                           |
| NOTIF-02 | Trigger due-soon reminders in staging using a controlled date/cron run.  | Only tasks in the configured UTC date range are considered; duplicate reminders follow intended behavior. |
| NOTIF-03 | Mark/read notifications and revisit the page.                            | Read state and unread count remain consistent after refresh/navigation.                                   |
| SET-01   | Change each available setting/theme and reload.                          | Setting persists and page remains legible/usable.                                                         |
| ERR-01   | Open invalid workspace, project, task, and blog routes.                  | Correct not-found UI appears with a working recovery/navigation link.                                     |
| ERR-02   | Exercise project/task save and move failure paths in staging.            | User receives an error; no false success is shown; optimistic UI rolls back when needed.                  |
| ERR-03   | Refresh during navigation and submit forms with a slow network.          | Loading states appear; repeated clicks do not create duplicate submissions.                               |
| A11Y-01  | Navigate forms, menus, dialogs, filters, and boards using keyboard only. | Focus is visible and ordered; controls have accessible names; dialogs can be dismissed.                   |
| A11Y-02  | Inspect validation errors and state changes with a screen reader.        | Errors/status updates are announced and connected to the related form controls.                           |
| RESP-01  | Test desktop, tablet, and narrow mobile widths.                          | No clipped controls, horizontal page overflow, hidden actions, or content covered by navigation.          |

## Release gate

Before release, run the automated checks, complete all applicable staging cases, verify
database migration status, and attach evidence for failures or blocked integration
cases. A blocked email/cron case must be rerun once its staging integration is available.
