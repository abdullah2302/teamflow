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
- Assigned, unfinished tasks one calendar day before their due date.

Due reminders are sent at 09:00 UTC by the daily Vercel Cron job. The Notifications
inbox also checks for tasks due tomorrow as a fallback. A unique task/date key prevents
duplicate reminders, and email delivery uses a database claim to prevent concurrent
cron and inbox checks from sending the same email twice. Failed email delivery is
recorded in the inbox and can be retried after correcting the SMTP configuration.

Set `CRON_SECRET` in the deployment environment. Vercel sends it as a bearer token when
calling `/api/cron/due-reminders`. For other hosting providers, schedule a daily
authorized `GET` request to that endpoint at 09:00 UTC.

Configure these server-side environment variables to enable email:

```dotenv
CRON_SECRET=generate-a-long-random-secret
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
