#!/usr/bin/env bash
# Usage: PGHOST=... PGUSER=postgres bash supabase/tests/run.sh   (uses a throwaway database)
set -euo pipefail
cd "$(dirname "$0")/.."
DB=template_test
dropdb --if-exists $DB; createdb $DB
run() { psql -q -v ON_ERROR_STOP=1 -d $DB -f "$1" >/dev/null; }
run tests/00_supabase_stub.sql
for f in 0*.sql; do run "$f"; done
run seeds/default.sql; run seeds/club.sql
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/scenarios.sql 2>&1 | grep -E 'ok:|FAIL|ERROR|PASSED' | sed 's/.*NOTICE:  //'
run 10_payments_mpesa.sql
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/mpesa.sql 2>&1 | sed 's/.*NOTICE:  //'
