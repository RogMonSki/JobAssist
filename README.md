# JobAssist

An AI-assisted job application tracker. Paste a job description and it extracts the skills the employer wants; upload your CV and it shows which of the most-requested skills you're missing across every job you've applied to; change an application's status and your funnel statistics update.

> **Live demo:** [jobassist.up.railway.app](https://jobassist.up.railway.app). Sign up for your own account. It runs on Railway's free plan, which sleeps when idle, so the first page after a quiet spell can take a few seconds to load.

![Dashboard with a CV, the application list and status controls](docs/screenshots/dashboard.png)

## Why not a spreadsheet?

Tracking applications in a spreadsheet works until you want to learn something from them. Every feature beyond basic tracking is here because a spreadsheet can't do it:

- **Job description extraction.** An LLM turns pasted job-description text into structured data: required and nice-to-have skills, years of experience asked for. Skill names are normalised (`react.js`, `ReactJS` → `React`) so they can be counted.
- **CV skill-gap analysis.** Your CV's skills are compared with every job you've tracked: React is asked for in 12 of 26 applications and is in your CV; Docker is asked for in 11 and isn't. The table is computed in SQL, not by the LLM.
- **CV evaluation.** The LLM writes a summary, strengths, gaps and suggestions *on top of* that table, which it is told to treat as fact. With too little data it falls back to a general critique and says so.
- **Funnel statistics.** Every status change is recorded, so the app can show reply rates per source, where rejections happen, the median time in each stage and applications sent per week.
- **Interview preparation.** For an application in the interview stage, the LLM produces guidance per interview stage named in the job description.
- **Reminders.** A daily job emails one digest per user: saved applications not sent after 7 days, and sent ones with no reply after 14.

![Statistics: reply rate, skills employers ask for, application funnel, sources, time in each stage, applications per week](docs/screenshots/stats.png)

![CV evaluation: the skill-gap table and an LLM evaluation grounded in it](docs/screenshots/evaluate.png)

## Tech stack

| Area | Choice |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS v4, React Router, Recharts |
| Backend | Node.js 22, Express 5, TypeScript (strict, ES modules) |
| Database | PostgreSQL, `pg`, forward-only SQL migrations with `node-pg-migrate` |
| Auth | bcrypt password hashes, JWT in an httpOnly cookie, per-user token versioning |
| LLM | Groq (`openai/gpt-oss-20b`) with strict JSON-schema output |
| Files | `multer`, `unpdf` (PDF) and `mammoth` (DOCX) for CV text extraction |
| Email | `node-cron` schedule; Brevo HTTP API in production, SMTP to Mailpit in development |
| Deployment | Multi-stage Docker image, Railway |

## Design decisions

- **Multi-user from the start.** Every user-owned table has a `user_id`, and every query is scoped by the signed-in user's id, never an id sent by the client. Someone else's record returns a 404, not a 403, so ids can't be probed.
- **Sessions that can be revoked.** The JWT carries the user's `token_version`, which is checked on every request (one primary-key lookup). Changing your password or choosing "Sign out everywhere" increments it, so every other session ends immediately. Sessions slide: an active user stays signed in, and a week without a visit signs them out.
- **The LLM is never the source of truth for numbers.** Skill counts, evidence tiers (none / 1–4 / 5+ applications) and the gap table are deterministic and unit-tested. The model only writes prose around data it is given.
- **One adapter per external service.** Groq, email and CV file storage each sit behind one module (`server/adapters/`), so switching provider touches one file. LLM replies are validated field by field from `unknown` before use.
- **No database connection held during an LLM call.** Routes call the model first, then write the result in one short transaction.
- **Status history as its own table.** The funnel, stage timings and reminders are all derived from `status_history`, not from a single `status` column. Moving an application back a stage takes it out of the later stages' statistics, without deleting any history.
- **Account deletion in one statement.** Every user-owned table references `users` with `ON DELETE CASCADE`, so deleting an account (after re-entering the password) removes all of its data atomically.
- **At-most-once reminders.** A run claims its rows with `UPDATE … WHERE reminder_sent_at IS NULL RETURNING`, so overlapping runs can't both send, and releases the claim if the email fails.
- **One origin.** In production, Express serves the built React app as well as the API, so the auth cookie is first-party and no CORS is needed. In development, Vite proxies `/api` to Express.
- **Accessible modals.** Dialogs use the native `<dialog>` element, so focus stays inside, the page behind is inert to screen readers, and focus returns to where it was.
- **Production-ready container.** A multi-stage Dockerfile builds both apps and ships only production dependencies, running as a non-root user. The server shuts down gracefully on `SIGTERM`, finishing in-flight requests before closing the database pool.

## Project structure

```
client/                React app
  src/pages/           one component per route
  src/components/      grouped by feature (applications, cvs, evaluation, stats, …) plus ui/ and layout/
server/                Express API
  routes/              HTTP handlers, all behind requireAuth except auth and health
  services/            domain logic, with unit tests alongside (skills, skillGap, stats, reminders, users)
  adapters/            external boundaries: llm.ts (Groq), mailer.ts (email), cvFiles.ts (file parsing)
  migrations/          SQL migrations (schema.sql is a generated snapshot)
Dockerfile             production image: built client + compiled server
```

## Running locally

**Prerequisites:** Node.js 22, PostgreSQL, a free [Groq API key](https://console.groq.com/keys), and optionally Podman or Docker for [Mailpit](https://mailpit.axllent.org/) (catches reminder emails locally).

```bash
git clone https://github.com/RogMonSki/JobAssist.git
cd JobAssist

createdb job_app_assistant

cd server
cp .env.example .env    # then fill in DATABASE_URL, JWT_SECRET and GROQ_API_KEY
npm install
npm run migrate         # creates the schema
npm run seed            # optional: a test account with ~27 demo applications
npm run dev             # API on http://localhost:3001

# in a second terminal
cd client
npm install
npm run dev             # app on http://localhost:5173
```

A random `JWT_SECRET` can be generated with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. The seeded account is `test@example.com` / `password123`. To see reminder emails, start Mailpit (`podman run -d --rm --name mailpit -p 1025:1025 -p 8025:8025 docker.io/axllent/mailpit`) and open http://localhost:8025.

To run the production image instead:

```bash
podman build -t jobassist .
podman run --rm --network host --env-file server/.env -e PORT=3101 jobassist   # http://localhost:3101
```

## Tests and checks

```bash
cd server && npm test          # unit tests for the domain logic (47 tests, Node's built-in runner)
cd server && npm run typecheck
cd client && npm run typecheck && npm run lint && npm run build
```

The unit tests cover the pure logic in `server/services/`: skill normalisation, evidence tiers, funnel and timing statistics, reminder windows and account input rules. Routes and the React app don't have automated tests yet; they were checked by hand and with Playwright during development.

## Known limitations

- **Skill matching is by name.** A CV listing PostgreSQL isn't credited with "SQL", and GitHub Actions doesn't count as "CI/CD". The normaliser merges spellings of the same skill but has no notion of one skill implying another.
- **LLM output varies.** The same job description can yield a slightly different skill list on different runs, and the advice can be generic. The prompts would benefit from tuning against more real job descriptions.
- **No email verification or password reset.** Email addresses can't be changed after sign-up.
- **Timings use the date a status was changed in the app**, so applications entered after the fact skew the stage statistics.
- **Reminders go out at the same time for everyone**; users have no time zone setting. On the live demo they run as a separate Railway cron job at 09:00 UTC (10:00 during British Summer Time), so they don't depend on the sleeping web server being awake.
- **CV files are stored in PostgreSQL** (`BYTEA`). That's fine at this scale; moving to object storage would only touch `server/adapters/cvFiles.ts`.

## About

A personal project built to learn React and Node.js in depth, alongside PostgreSQL, by building something with real users, real data and an LLM in the loop.
