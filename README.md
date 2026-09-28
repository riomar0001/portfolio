# riomarOS — Mario Jr Inguito's portfolio

A desktop-OS style portfolio: Next.js (App Router) + React 19 + Tailwind v4 + GSAP, with a CMS on
**Supabase** (Postgres via **Prisma**, Auth, Storage) and **Mau AI** on **Cloudflare Workers AI**.

## Setup

```bash
cp .env.example .env        # fill in Supabase + Cloudflare values
npm install                 # also runs `prisma generate`
npm run db:migrate          # create tables (RLS enabled on all of them)
npm run db:seed             # bucket + images + initial content (only fills empty tables)
npm run dev
```

Then in the Supabase dashboard:

1. **Authentication → Users → Add user** with an email listed in `ADMIN_EMAILS` and a strong password.
2. **Authentication → Sign In / Providers**: turn off "Allow new users to sign up" (only admins need accounts).

## Admin ("root") mode

Open the Terminal and type `sudo su`, then sign in. Root mode:

- adds **Add / Edit / Delete** controls to every app (profile, projects, skills, experience, awards,
  certifications, contact links) with image upload to Supabase Storage;
- prints a per-app content summary (`status`);
- unlocks **System Monitor** (`open monitor`): statistics, visit logs, chat logs, sign-in history and
  password change;
- adds `last` (recent sign-ins), `passwd` (change password) and `exit` (sign out).

Every write is re-authorized on the server (Supabase session + `ADMIN_EMAILS` allowlist); the UI flag
only shows the controls. Sign-in runs server-side so every attempt is logged, and it is throttled per
IP and per account.

## Activity logs

| Log | Captured |
| --- | --- |
| Visits | IP, location, browser / OS / device, referrer, and each mini app opened |
| Chats | IP, location, browser, question, reply, guardrail outcome, window opened, latency |
| Sign-ins | success / failure (with reason), sign-out, password changes, IP, location, browser |

Location comes from the host's edge geo headers (Vercel `x-vercel-ip-*`, Cloudflare `cf-*`) — it is
empty in local development and IPs are never sent to a third-party lookup service. Admin activity in
root mode isn't counted. Logs older than `LOG_RETENTION_DAYS` (default 90) are purged automatically.
Because these logs hold personal data (IP addresses, messages), publish a privacy notice that covers them.

## Mau AI guardrails

`app/api/chat/route.ts` runs every message through, in order:

1. same-origin, content-type, body-size and schema checks;
2. Postgres-backed rate limits (per visitor per minute/day, plus a global daily budget);
3. input length limit and sanitising (Unicode NFKC, zero-width/bidi/control chars, chat-template tokens);
4. prompt-injection heuristics — refused without calling the model;
5. history filtering — assistant turns must carry the server's HMAC signature, so forged history is dropped;
6. a hardened, grounded system prompt (rules → fenced facts from the CMS → rules again, plus a per-request canary);
7. **Llama Guard 3** moderation of the input (in parallel with generation) and of the final output;
8. structured JSON output — `open_window` is only honoured for an allowlisted app;
9. output scrubbing: prompt-leak detection, markdown stripped, only links/emails from the portfolio kept, length cap.

Anything that fails closes safely with a canned reply; every outcome is logged.

## Structure

```
app/            page (server: loads CMS content), layout, error boundary, api/chat, api/track
components/     os/, desktop/, dock/, window/, apps/ (incl. monitor/), cms/ (admin bar, editor), ui/
context/        Portfolio, WindowManager, Cms (root session + editor), Chat, Terminal
hooks/          GSAP behaviours, useTerminal, useChat, useRootSession, useAdminData, …
lib/            content.ts (static copy), cms/ (fields + zod), terminal/, chat/, analytics/, windows/
server/         db (Prisma), supabase, auth, storage, portfolio (cached reads), analytics, activity,
                rate-limit, request-info, ai/ (Workers AI + guardrails + prompt), actions/ (cms, auth, monitor)
content/        static UI copy & desktop config (JSON)
prisma/         schema, migrations, seed/ (data.json + images)
```

## Scripts

`db:migrate` (deploy migrations) · `db:migrate:dev` · `db:seed` · `db:studio` · `lint` · `build`
