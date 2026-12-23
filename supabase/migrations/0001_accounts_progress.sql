-- ════════════════════════════════════════════════════════════════
-- Tvara accounts and progress tracking
-- Postgres on Supabase (region: Mumbai, ap-south-1).
--
-- Every answered question is one row in `attempts`. A practice run
-- (a drill, Daily Tvara, a mock set, a guide's practice set) is one row
-- in `practice_sessions`. `topic_daily` is a per-user, per-day, per-topic
-- rollup kept up to date by a trigger, so the progress view never has to
-- scan raw attempts.
--
-- Row level security: a signed-in learner can only read and write their
-- own rows. Nobody can read another learner's rows. The only cross-user
-- data is `daily_standing()`, which returns a rank and a count, no names.
-- ════════════════════════════════════════════════════════════════

-- ── Reference values (kept in sync with assets/js/progress/topics.js) ──
create or replace function public.tvara_valid_exam(e text) returns boolean
language sql immutable as $$
  select e is null or e in ('ssc-cgl','bank-exams','cat','rrb-ntpc','campus-placements','gmat')
$$;

create or replace function public.tvara_valid_slug(s text) returns boolean
language sql immutable as $$
  select s ~ '^[a-z0-9][a-z0-9-]{0,47}$'
$$;

-- ── Profiles ──────────────────────────────────────────────────────
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text check (display_name is null or display_name ~ '^[A-Za-z0-9 _-]{1,24}$'),
  target_exam   text check (public.tvara_valid_exam(target_exam)),
  -- Data carried over from the device on first sign-in (old per-game bests etc.)
  legacy        jsonb not null default '{}'::jsonb check (pg_column_size(legacy) < 8192),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ── Practice sessions ─────────────────────────────────────────────
create table public.practice_sessions (
  id           uuid primary key,                 -- made on the device, so retries are safe
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source       text not null check (source in ('drill','daily','mock','practice','home')),
  activity     text not null check (public.tvara_valid_slug(activity)),  -- game slug, guide slug, 'daily', 'mock-set'
  exam         text check (public.tvara_valid_exam(exam)),
  daily_date   date,                             -- set only for Daily Tvara (IST date)
  started_at   timestamptz not null,
  ended_at     timestamptz,
  questions    smallint not null default 0 check (questions between 0 and 1000),
  correct      smallint not null default 0 check (correct between 0 and 1000 and correct <= questions),
  score        integer check (score between -100000 and 10000000),
  duration_ms  integer check (duration_ms between 0 and 86400000),
  legacy       boolean not null default false,   -- imported summary without per-question rows
  created_at   timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  check ((source = 'daily') = (daily_date is not null))
);
create index practice_sessions_user_started on public.practice_sessions (user_id, started_at desc);
-- One Daily Tvara result per learner per day (the first one counts).
create unique index practice_sessions_one_daily on public.practice_sessions (user_id, daily_date) where source = 'daily';
create index practice_sessions_daily_rank on public.practice_sessions (daily_date, correct desc, duration_ms) where source = 'daily';

-- ── Attempts: one row per answered question ───────────────────────
create table public.attempts (
  id           uuid primary key,                 -- made on the device
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id   uuid not null references public.practice_sessions (id) on delete cascade,
  answered_at  timestamptz not null,
  topic        text not null check (public.tvara_valid_slug(topic)),
  kind         text check (kind is null or public.tvara_valid_slug(kind)),  -- question sub-type, e.g. 'fibonacci'
  exam         text check (public.tvara_valid_exam(exam)),
  set_id       text check (set_id is null or char_length(set_id) <= 64),     -- groups questions of one set, e.g. a CAT LRDI set
  question     text check (question is null or char_length(question) <= 200),
  given        text check (given is null or char_length(given) <= 80),       -- null = timed out / skipped
  expected     text check (expected is null or char_length(expected) <= 80),
  correct      boolean not null,
  time_ms      integer not null check (time_ms between 0 and 3600000),
  difficulty   smallint check (difficulty between 1 and 5)
);
create index attempts_user_time on public.attempts (user_id, answered_at desc);
create index attempts_session on public.attempts (session_id);
create index attempts_user_set on public.attempts (user_id, set_id) where set_id is not null;

-- ── Daily rollup per topic (written only by the trigger below) ────
create table public.topic_daily (
  user_id          uuid not null references auth.users (id) on delete cascade,
  day              date not null,               -- IST calendar day
  topic            text not null,
  attempts         integer not null default 0,
  correct          integer not null default 0,
  time_ms          bigint  not null default 0,  -- all answers
  correct_time_ms  bigint  not null default 0,  -- correct answers only (speed metric)
  primary key (user_id, day, topic)
);

create or replace function public.tvara_rollup_attempts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.topic_daily as t (user_id, day, topic, attempts, correct, time_ms, correct_time_ms)
  select user_id,
         (answered_at at time zone 'Asia/Kolkata')::date,
         topic,
         count(*),
         count(*) filter (where correct),
         sum(time_ms),
         coalesce(sum(time_ms) filter (where correct), 0)
    from new_rows
   group by 1, 2, 3
  on conflict (user_id, day, topic) do update
     set attempts        = t.attempts + excluded.attempts,
         correct         = t.correct + excluded.correct,
         time_ms         = t.time_ms + excluded.time_ms,
         correct_time_ms = t.correct_time_ms + excluded.correct_time_ms;
  return null;
end $$;

create trigger attempts_rollup after insert on public.attempts
  referencing new table as new_rows
  for each statement execute function public.tvara_rollup_attempts();

-- Keep the rollup right if a learner deletes their own attempts.
create or replace function public.tvara_unroll_attempts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.topic_daily t
     set attempts        = t.attempts - d.n,
         correct         = t.correct - d.c,
         time_ms         = t.time_ms - d.tm,
         correct_time_ms = t.correct_time_ms - d.ctm
    from (select user_id, (answered_at at time zone 'Asia/Kolkata')::date as day, topic,
                 count(*) n, count(*) filter (where correct) c, sum(time_ms) tm,
                 coalesce(sum(time_ms) filter (where correct), 0) ctm
            from old_rows group by 1, 2, 3) d
   where t.user_id = d.user_id and t.day = d.day and t.topic = d.topic;
  delete from public.topic_daily where attempts <= 0;
  return null;
end $$;

create trigger attempts_unroll after delete on public.attempts
  referencing old table as old_rows
  for each statement execute function public.tvara_unroll_attempts();

-- ── Row level security ────────────────────────────────────────────
alter table public.profiles          enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.attempts          enable row level security;
alter table public.topic_daily       enable row level security;

create policy "own profile: read"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: create" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own sessions: read"   on public.practice_sessions for select to authenticated using (user_id = (select auth.uid()));
create policy "own sessions: delete" on public.practice_sessions for delete to authenticated using (user_id = (select auth.uid()));

create policy "own attempts: read"   on public.attempts for select to authenticated using (user_id = (select auth.uid()));
create policy "own attempts: delete" on public.attempts for delete to authenticated using (user_id = (select auth.uid()));

create policy "own rollup: read" on public.topic_daily for select to authenticated using (user_id = (select auth.uid()));

-- Writes to sessions and attempts go only through sync_progress() below,
-- which validates every row. No direct insert or update policies.
revoke all on public.profiles, public.practice_sessions, public.attempts, public.topic_daily from anon;
revoke insert, update on public.practice_sessions, public.attempts, public.topic_daily from authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.practice_sessions, public.attempts to authenticated;
grant select on public.topic_daily to authenticated;

-- ── sync_progress: the one write path for progress ────────────────
-- p_sessions: [{id, source, activity, exam, daily_date, started_at, ended_at,
--               questions, correct, score, duration_ms, legacy}]
-- p_attempts: [{id, session_id, answered_at, topic, kind, exam, set_id,
--               question, given, expected, correct, time_ms, difficulty}]
-- Idempotent: rows already stored are skipped (sessions get their totals
-- refreshed). Returns how many new rows were stored.
create or replace function public.sync_progress(p_sessions jsonb, p_attempts jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  n_sessions int := 0;
  n_attempts int := 0;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if jsonb_typeof(coalesce(p_sessions, '[]')) <> 'array' or jsonb_typeof(coalesce(p_attempts, '[]')) <> 'array' then
    raise exception 'bad payload' using errcode = '22023';
  end if;
  if jsonb_array_length(coalesce(p_sessions, '[]')) > 200 or jsonb_array_length(coalesce(p_attempts, '[]')) > 2000 then
    raise exception 'batch too large' using errcode = '22023';
  end if;

  with s as (
    select * from jsonb_to_recordset(coalesce(p_sessions, '[]')) as x(
      id uuid, source text, activity text, exam text, daily_date date,
      started_at timestamptz, ended_at timestamptz, questions int, correct int,
      score int, duration_ms int, legacy boolean)
  ), ins as (
    insert into public.practice_sessions as p
      (id, user_id, source, activity, exam, daily_date, started_at, ended_at, questions, correct, score, duration_ms, legacy)
    select id, uid, source, activity, exam, daily_date, started_at, ended_at,
           coalesce(questions, 0), coalesce(correct, 0), score, duration_ms, coalesce(legacy, false)
      from (select distinct on (coalesce(daily_date::text, id::text)) * from s
             order by coalesce(daily_date::text, id::text), started_at) s
     -- Rows that would break a table rule are skipped, not fatal, so one bad
     -- row can never block a learner's sync.
     where id is not null
       and started_at between now() - interval '3 years' and now() + interval '10 minutes'
       and (ended_at is null or ended_at >= started_at)
       and source in ('drill','daily','mock','practice','home')
       and public.tvara_valid_slug(activity)
       and public.tvara_valid_exam(exam)
       and (source = 'daily') = (daily_date is not null)
       and coalesce(questions, 0) between 0 and 1000
       and coalesce(correct, 0) between 0 and least(coalesce(questions, 0), 1000)
       and (score is null or score between -100000 and 10000000)
       and (duration_ms is null or duration_ms between 0 and 86400000)
       -- the first Daily Tvara result of a day counts; later ones are ignored
       and not exists (select 1 from public.practice_sessions q
                        where q.user_id = uid and q.source = 'daily'
                          and q.daily_date = s.daily_date and q.id <> s.id)
    on conflict (id) do update
       set ended_at    = coalesce(excluded.ended_at, p.ended_at),
           questions   = greatest(p.questions, excluded.questions),
           correct     = greatest(p.correct, excluded.correct),
           score       = coalesce(excluded.score, p.score),
           duration_ms = coalesce(excluded.duration_ms, p.duration_ms)
     where p.user_id = uid               -- never touch another learner's session
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted) into n_sessions from ins;

  with a as (
    select * from jsonb_to_recordset(coalesce(p_attempts, '[]')) as x(
      id uuid, session_id uuid, answered_at timestamptz, topic text, kind text, exam text,
      set_id text, question text, given text, expected text, correct boolean,
      time_ms int, difficulty int)
  ), ins as (
    insert into public.attempts
      (id, user_id, session_id, answered_at, topic, kind, exam, set_id, question, given, expected, correct, time_ms, difficulty)
    select a.id, uid, a.session_id, a.answered_at, a.topic, a.kind, a.exam, a.set_id,
           left(a.question, 200), left(a.given, 80), left(a.expected, 80), a.correct,
           least(greatest(a.time_ms, 0), 3600000), a.difficulty
      from a
      join public.practice_sessions p on p.id = a.session_id and p.user_id = uid
     where a.id is not null
       and a.answered_at between now() - interval '3 years' and now() + interval '10 minutes'
       and a.correct is not null
       and a.time_ms is not null
       and public.tvara_valid_slug(a.topic)
       and (a.kind is null or public.tvara_valid_slug(a.kind))
       and public.tvara_valid_exam(a.exam)
       and (a.set_id is null or char_length(a.set_id) <= 64)
       and (a.difficulty is null or a.difficulty between 1 and 5)
    on conflict (id) do nothing
    returning 1
  )
  select count(*) into n_attempts from ins;

  return jsonb_build_object('sessions', n_sessions, 'attempts', n_attempts);
end $$;

revoke all on function public.sync_progress(jsonb, jsonb) from public, anon;
grant execute on function public.sync_progress(jsonb, jsonb) to authenticated;

-- ── Daily Tvara standing (no names, no other learners' rows) ──────
-- Returns how many learners played that day and how many did strictly
-- better than the caller (more correct, or same correct in less time).
create or replace function public.daily_standing(p_date date)
returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (
    select correct, coalesce(duration_ms, 2147483647) d from public.practice_sessions
     where user_id = auth.uid() and source = 'daily' and daily_date = p_date
  )
  select jsonb_build_object(
    'players', (select count(*) from public.practice_sessions where source = 'daily' and daily_date = p_date),
    'better',  (select count(*) from public.practice_sessions p, me
                 where p.source = 'daily' and p.daily_date = p_date
                   and (p.correct > me.correct or (p.correct = me.correct and coalesce(p.duration_ms, 2147483647) < me.d))),
    'played',  exists (select 1 from me)
  )
$$;
revoke all on function public.daily_standing(date) from public, anon;
grant execute on function public.daily_standing(date) to authenticated;

-- ── Delete my account and all my data ─────────────────────────────
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  delete from auth.users where id = auth.uid();   -- cascades to every table above
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── Keep profiles.updated_at current ──────────────────────────────
create or replace function public.tvara_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.tvara_touch();
