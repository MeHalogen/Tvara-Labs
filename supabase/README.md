# Tvara accounts and progress: setup

Accounts are optional. Until `assets/js/progress/config.js` has a Supabase URL and anon key,
the site hides sign-in and keeps all progress on the device. Nothing breaks.

## How it fits together

- **On the device** (`assets/js/progress/`): every answer is written to IndexedDB by `track.js`
  (Daily Tvara, mock set, home challenge, guide practice sets, and the eight drills through the
  `tvara:attempt` event from `drill-kit.js`). Works offline and without an account.
- **In the cloud** (Supabase Postgres, Mumbai): `practice_sessions` (one row per run),
  `attempts` (one row per answer: topic, question, your answer, correct answer, right or wrong,
  time in ms, difficulty, set id), `topic_daily` (per-day, per-topic rollup kept by a trigger),
  `profiles`. Row level security: each learner reads and writes only their own rows.
- **Sync** (`cloud.js`): the only write path is the `sync_progress()` function, which validates
  every row, ignores duplicates (ids are made on the device) and skips bad rows instead of failing.
  Answers made before sign-in are added only after the learner agrees.
- **Progress page** (`/progress/`, `progress-page.js`, `stats.js`): accuracy and speed this week
  vs last, improvement since the first days (like-for-like by topic), 12-week trend, weak spots,
  exam readiness, every topic, Daily Tvara history and rank, calendar, question sets, mistakes
  to review, export and delete.

## One-time setup (owner)

1. **Create the project.** supabase.com → New project → Region **South Asia (Mumbai)**.
   Save the database password somewhere safe.
2. **Create the tables.** SQL Editor → paste `supabase/migrations/0001_accounts_progress.sql` → Run.
3. **URLs.** Authentication → URL Configuration:
   - Site URL: `https://tvaralabs.in`
   - Redirect URLs: `https://tvaralabs.in/progress/` (add a Netlify preview URL too if you test there)
4. **Google sign-in.** In Google Cloud Console create an OAuth client (type: Web application) with
   the redirect URI that Supabase shows under Authentication → Providers → Google. Paste the client
   ID and secret into Supabase and switch Google on. Set the OAuth consent screen app name to Tvara.
5. **Email codes.** Authentication → Providers → Email: make sure it is on.
   Authentication → Email Templates → Magic Link: include `{{ .Token }}` so the email shows
   a 6-digit code. Supabase's built-in mailer is for testing only, so for launch connect a sending
   service under Authentication → SMTP Settings (for example Resend, with tvaralabs.in verified).
   If you prefer, launch with Google only by setting `emailCode: false` in `config.js`.
6. **Connect the site.** Project Settings → API: copy the Project URL and the `anon` public key into
   `assets/js/progress/config.js`. The anon key is designed to be public.
7. **Before going live:** move to the Pro plan for daily backups, and check the privacy policy's
   "Optional accounts" section matches what you switched on.

## Tests

```bash
supabase/tests/run.sh               # migration + RLS + sync tests on a throwaway local Postgres
cd tests && npm install && npm i --no-save esbuild && npm test   # device store, stats, page render
```

## Costs (Supabase pricing page, read Dec 2026)

- Free: 50,000 monthly active users, 500 MB database, no backups, pauses after a week with no traffic.
- Pro: $25 a month, 100,000 monthly active users, 8 GB database, daily backups kept 7 days,
  then $0.125 per extra GB a month.
- Estimate at 1 lakh visitors a month with 20 to 30 thousand signed in: about 1 to 1.5 GB of new
  answers a month, so Pro at about $25 to $35 a month in the first year.
