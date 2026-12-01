# Authentication (Supabase)

Supabase Auth handles accounts, passwords, email confirmation and sessions. The app keeps its own data
(teams, projects, tasks) in PostgreSQL through Prisma and links the two with `Member.userId`.

## How it fits together

```
Browser ──cookie──▶ middleware.ts ──▶ refreshes the Supabase session (getClaims)
                          │              /app/* without a session  → /login?next=...
                          │              /login while signed in    → /app
                          ▼
              Server Components / Server Actions
                          │  requireMember(teamSlug)  ← every page, layout and action
                          ▼
                 Prisma: Member { userId, workspaceId, role }
```

| File                                          | What it does                                                               |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| `middleware.ts`, `lib/supabase/middleware.ts` | Refreshes the session, redirects signed-out and signed-in users.           |
| `lib/supabase/server.ts`                      | Supabase client for Server Components, Actions and Route Handlers.         |
| `lib/auth.ts`                                 | `getCurrentUser`, `requireUser`, `requireMember` (the authorization gate). |
| `features/auth/actions.ts`                    | `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `updatePassword`.   |
| `app/auth/confirm/route.ts`                   | Landing page for the links in Supabase emails.                             |
| `features/auth/claim.ts`                      | Attaches pending invitations to a confirmed account.                       |

## Who can do what

| Action                                | Owner | Admin | Member |
| ------------------------------------- | :---: | :---: | :----: |
| See the team, projects and tasks      |  yes  |  yes  |  yes   |
| Create projects and tasks, move tasks |  yes  |  yes  |  yes   |
| Delete tasks                          |  yes  |  yes  |  yes   |
| Invite members                        |  yes  |  yes  |   no   |
| Delete a project                      |  yes  |  yes  |   no   |

People who are not members of a team get a 404 for its URLs. Public project pages (`/p/...`) need no login.

## Invitations

Inviting someone creates a `Member` row with their email and no `userId`. When that person signs up or logs in
with the same email, and the email is **confirmed**, the row is attached to their account automatically.
Confirmation is required so nobody can claim an invitation by signing up with someone else's address.

## Setup in the Supabase dashboard

1. **Keys:** Project Settings → API Keys. Copy the project URL and the publishable key into `.env`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Never put the secret key in a `NEXT_PUBLIC_` variable.
2. **Email provider:** Authentication → Sign In / Providers → Email must be enabled.
   "Confirm email" can stay on (recommended). If it is off, signup logs the user in immediately.
3. **URLs:** Authentication → URL Configuration.
   - Site URL: `http://localhost:3000` (your production URL later).
   - Redirect URLs: add `http://localhost:3000/**` (and your production domain with `/**`).
     Without this, the confirmation and reset links are rejected.
4. **Email templates (optional):** the default links work (they return `?code=...`). If you change the templates
   to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, that works too. The route supports both.
5. **Database:** apply the new migration (adds `Member.userId`), then optionally seed:

   ```bash
   npm run db:deploy          # or paste prisma/migrations/20261127000000_member_user_id/migration.sql in the SQL editor
   SEED_OWNER_EMAIL=you@example.com npm run db:seed
   ```

   Sign up with that email, confirm it, and the three demo teams appear in your account.

6. Keep Row Level Security **enabled** on the four app tables. Prisma connects as `postgres` and is not affected by it.

## Limits to know about

- Supabase's built-in email sender is rate-limited. For real use, configure your own SMTP provider.
- There is no social login yet (Google, GitHub). Supabase supports it; it needs a provider app and one more action.
- Password rules are enforced here (8 to 72 characters) and by Supabase's own settings.

## Implementation notes

- **Do not `.bind()` a value onto the sign-in action.** An earlier version used `signIn.bind(null, next)`. In testing, submitting
  that form made the server run out of memory. The redirect target now travels in a hidden `next` field and is checked by `safeNext`
  (only paths on this site are accepted).
- Every page, layout and Server Action calls `requireMember(teamSlug)`. Pages and layouts render in parallel, so a page must
  not rely on its layout for protection.
- `/app/debug/cache` and the other `/app/*` routes are behind the middleware, and the debug page is additionally off in production
  unless `ENABLE_CACHE_DEBUG=true`.
