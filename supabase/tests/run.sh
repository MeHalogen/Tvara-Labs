#!/usr/bin/env bash
# Runs the migration and the SQL tests on a throwaway local Postgres.
# Usage: supabase/tests/run.sh   (needs Postgres 15+ server binaries on PATH or in /usr/lib/postgresql/*/bin)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"; export PATH="$bin:$PATH"
tmp="$(mktemp -d)"; trap 'pg_ctl -D "$tmp/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
initdb -D "$tmp/db" -A trust -U postgres >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -p 54329 -c listen_addresses=''" -l "$tmp/log" start >/dev/null
run() { psql -h "$tmp" -p 54329 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
run -f "$here/stub_auth.sql"
run -f "$here/../migrations/0001_accounts_progress.sql"
run -f "$here/test_progress.sql" >/dev/null
echo "SQL tests passed"
