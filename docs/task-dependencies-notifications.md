# Task dependencies and notifications

## Task dependencies

When creating or editing a task, select the tasks that must finish first. Dependencies
are limited to the same project, and the server rejects self-dependencies and cycles.
The board shows unfinished blockers on each task card. Dependencies are advisory:
members can still move a task to Done while blockers remain.

## Notifications

TeamFlow creates in-app notifications and attempts to email the recipient for:

- A task assigned to a member, including when its assignee changes.
- An assigned task becoming unblocked after its dependencies are completed.
- Assigned tasks due today or tomorrow.

Due-date alerts are checked when the member opens the Notifications inbox. There is no
scheduled job in this application, so a due-soon email is not sent until that inbox is
opened. A due reminder is created once per task and due date. Failed email delivery is
recorded in the inbox and can be retried after correcting the SMTP configuration.

Configure these server-side environment variables to enable email:

```dotenv
NOTIFICATION_SMTP_HOST=smtp.example.com
NOTIFICATION_SMTP_PORT=587
NOTIFICATION_SMTP_SECURE=false
NOTIFICATION_SMTP_USER=your-smtp-user
NOTIFICATION_SMTP_PASSWORD=your-smtp-password
NOTIFICATION_FROM_EMAIL=notifications@example.com
NEXT_PUBLIC_SITE_URL=https://your-teamflow-domain.example
```

Port 465 uses TLS automatically. For other ports, set `NOTIFICATION_SMTP_SECURE=true`
only when your provider requires an immediate TLS connection. SMTP username and password
must either both be configured or both be omitted. This notification SMTP configuration
is separate from the SMTP settings used by Supabase Auth.

Apply the database migration and regenerate Prisma Client after pulling the feature:

```bash
npm run db:deploy
npm run db:generate
```
