-- SQL tests for 0001_accounts_progress.sql. Each check raises on failure.
\set ON_ERROR_STOP 1

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com');

create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u, false);
  execute 'set role authenticated';
end $$;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', msg; end if; end $$;

-- ── Learner A syncs one drill session with three answers ──
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok(
  (select public.sync_progress(
    '[{"id":"aaaaaaaa-0000-0000-0000-000000000001","source":"drill","activity":"speed-math",
       "started_at":"2026-12-20T10:00:00Z","ended_at":"2026-12-20T10:01:00Z","questions":3,"correct":2,"score":40,"duration_ms":60000}]',
    '[{"id":"bbbbbbbb-0000-0000-0000-000000000001","session_id":"aaaaaaaa-0000-0000-0000-000000000001","answered_at":"2026-12-20T10:00:10Z","topic":"multiplication-tricks","question":"12 × 7","given":"84","expected":"84","correct":true,"time_ms":3000},
      {"id":"bbbbbbbb-0000-0000-0000-000000000002","session_id":"aaaaaaaa-0000-0000-0000-000000000001","answered_at":"2026-12-20T10:00:20Z","topic":"multiplication-tricks","question":"13 × 7","given":"91","expected":"91","correct":true,"time_ms":5000},
      {"id":"bbbbbbbb-0000-0000-0000-000000000003","session_id":"aaaaaaaa-0000-0000-0000-000000000001","answered_at":"2026-12-20T19:00:00Z","topic":"percentages","question":"10% of 50","given":null,"expected":"5","correct":false,"time_ms":9000}]'
  ) = '{"sessions":1,"attempts":3}'::jsonb), 'first sync stores 1 session and 3 attempts');

-- Same payload again is a no-op (idempotent)
select pg_temp.ok(
  (select public.sync_progress(
    '[{"id":"aaaaaaaa-0000-0000-0000-000000000001","source":"drill","activity":"speed-math","started_at":"2026-12-20T10:00:00Z","questions":3,"correct":2}]',
    '[{"id":"bbbbbbbb-0000-0000-0000-000000000001","session_id":"aaaaaaaa-0000-0000-0000-000000000001","answered_at":"2026-12-20T10:00:10Z","topic":"multiplication-tricks","correct":true,"time_ms":3000}]'
  ) = '{"sessions":0,"attempts":0}'::jsonb), 'repeat sync stores nothing new');
select pg_temp.ok((select count(*) from public.attempts) = 3, 'still 3 attempts');

-- Rollup: 19:00 UTC on Dec 20 is Dec 21 in IST, so two days
select pg_temp.ok((select attempts from public.topic_daily where day = '2026-12-20' and topic = 'multiplication-tricks') = 2, 'rollup counts attempts');
select pg_temp.ok((select correct_time_ms from public.topic_daily where day = '2026-12-20' and topic = 'multiplication-tricks') = 8000, 'rollup sums correct time');
select pg_temp.ok((select correct from public.topic_daily where day = '2026-12-21' and topic = 'percentages') = 0, 'rollup uses IST day');

-- Bad rows are skipped, not fatal
select pg_temp.ok(
  (select public.sync_progress(
    '[{"id":"aaaaaaaa-0000-0000-0000-000000000002","source":"hack","activity":"x","started_at":"2026-12-20T10:00:00Z"},
      {"id":"aaaaaaaa-0000-0000-0000-000000000003","source":"practice","activity":"percentages","started_at":"2026-12-21T10:00:00Z","questions":1,"correct":1}]',
    '[{"id":"bbbbbbbb-0000-0000-0000-000000000010","session_id":"aaaaaaaa-0000-0000-0000-000000000003","answered_at":"2026-12-21T10:00:05Z","topic":"BAD TOPIC","correct":true,"time_ms":1000},
      {"id":"bbbbbbbb-0000-0000-0000-000000000011","session_id":"aaaaaaaa-0000-0000-0000-000000000003","answered_at":"2026-12-21T10:00:06Z","topic":"percentages","correct":true,"time_ms":999999999}]'
  ) = '{"sessions":1,"attempts":1}'::jsonb), 'invalid session and topic skipped');
select pg_temp.ok((select time_ms from public.attempts where id = 'bbbbbbbb-0000-0000-0000-000000000011') = 3600000, 'time clamped to 1 hour');

-- Daily Tvara: only the first result of a day counts, even inside one batch
select pg_temp.ok(
  (select public.sync_progress(
    '[{"id":"dddddddd-0000-0000-0000-000000000001","source":"daily","activity":"daily","daily_date":"2026-12-22","started_at":"2026-12-22T05:00:00Z","questions":10,"correct":7,"duration_ms":80000},
      {"id":"dddddddd-0000-0000-0000-000000000002","source":"daily","activity":"daily","daily_date":"2026-12-22","started_at":"2026-12-22T06:00:00Z","questions":10,"correct":10,"duration_ms":50000}]',
    '[]') = '{"sessions":1,"attempts":0}'::jsonb), 'one daily per day');
select pg_temp.ok((select correct from public.practice_sessions where source = 'daily') = 7, 'first daily kept');

-- Writing directly to tables is refused
do $$ begin
  insert into public.attempts (id, session_id, answered_at, topic, correct, time_ms)
  values (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', now(), 'percentages', true, 1);
  raise exception 'FAILED: direct insert allowed';
exception when insufficient_privilege then null; end $$;

-- ── Learner B cannot see or touch A's data ──
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select pg_temp.ok((select count(*) from public.attempts) = 0, 'B sees no attempts of A');
select pg_temp.ok((select count(*) from public.topic_daily) = 0, 'B sees no rollup of A');
select pg_temp.ok((select count(*) from public.practice_sessions) = 0, 'B sees no sessions of A');
-- B tries to attach attempts to A's session and to overwrite it
select pg_temp.ok(
  (select public.sync_progress(
    '[{"id":"aaaaaaaa-0000-0000-0000-000000000001","source":"drill","activity":"speed-math","started_at":"2026-12-20T10:00:00Z","questions":999,"correct":999}]',
    '[{"id":"bbbbbbbb-0000-0000-0000-000000000099","session_id":"aaaaaaaa-0000-0000-0000-000000000001","answered_at":"2026-12-20T10:00:10Z","topic":"percentages","correct":true,"time_ms":1}]'
  ) = '{"sessions":0,"attempts":0}'::jsonb), 'B cannot write into A session');
delete from public.attempts;  -- deletes nothing of A's
reset role;
select pg_temp.ok((select questions from public.practice_sessions where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 3, 'A session unchanged');
select pg_temp.ok((select count(*) from public.attempts) = 4, 'A attempts intact');

-- Daily standing: B plays the same day with a better score
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select public.sync_progress('[{"id":"dddddddd-0000-0000-0000-000000000003","source":"daily","activity":"daily","daily_date":"2026-12-22","started_at":"2026-12-22T07:00:00Z","questions":10,"correct":9,"duration_ms":70000}]', '[]');
reset role;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((select public.daily_standing('2026-12-22')) = '{"players":2,"better":1,"played":true}'::jsonb, 'A ranks 2 of 2');

-- Profiles
insert into public.profiles (id, display_name, target_exam) values ('11111111-1111-1111-1111-111111111111', 'Quick Fox', 'cat');
do $$ begin
  insert into public.profiles (id) values ('22222222-2222-2222-2222-222222222222');
  raise exception 'FAILED: created someone else''s profile';
exception when insufficient_privilege then null; end $$;

-- Deleting own attempts updates the rollup
delete from public.attempts where id = 'bbbbbbbb-0000-0000-0000-000000000003';
select pg_temp.ok(not exists (select 1 from public.topic_daily where day = '2026-12-21' and topic = 'percentages' and attempts > 1), 'rollup after delete');
select pg_temp.ok((select attempts from public.topic_daily where day = '2026-12-21' and topic = 'percentages') = 1, 'rollup keeps remaining attempt');

-- Account deletion removes everything
select public.delete_my_account();
reset role;
select pg_temp.ok(not exists (select 1 from auth.users where id = '11111111-1111-1111-1111-111111111111'), 'user deleted');
select pg_temp.ok((select count(*) from public.attempts where user_id = '11111111-1111-1111-1111-111111111111') = 0, 'attempts deleted');
select pg_temp.ok((select count(*) from public.topic_daily where user_id = '11111111-1111-1111-1111-111111111111') = 0, 'rollup deleted');
select pg_temp.ok((select count(*) from public.practice_sessions) = 1, 'B data kept');

-- Anonymous visitors can do nothing
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$ begin
  perform public.sync_progress('[]', '[]');
  raise exception 'FAILED: anon could call sync';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform count(*) from public.attempts;
  raise exception 'FAILED: anon could read attempts';
exception when insufficient_privilege then null; end $$;
reset role;
