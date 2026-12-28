#!/usr/bin/env bash
# Installe Tandem, puis tere.sql deux fois, sur un Postgres qui imite Supabase :
#   1. le schéma et les données de Tandem doivent rester identiques au caractère près ;
#   2. les règles d'accès de Tere sont jouées avec trois personnes.
# Usage : bash supabase/tests/run.sh <chemin du schema.sql de Tandem>   (variables PG* habituelles)
set -euo pipefail
tandem="${1:?chemin du schema.sql de Tandem}"
here="$(cd "$(dirname "$0")" && pwd)"
db="${TERE_TEST_DB:-tere_test}"
export PSQLRC=/dev/null
psql -q -d postgres -c "drop database if exists $db" -c "create database $db"
run() { psql -v ON_ERROR_STOP=1 -q -d "$db" "$@"; }

# Tout ce qui n'est pas à Tere : définitions (tables, fonctions, règles, déclencheurs, droits, publication) et bucket.
snapshot() {
  pg_dump -d "$db" --schema-only | grep -v '^\\\(un\)\?restrict' | awk 'BEGIN{RS="\n--\n-- Name: "} tolower($0) !~ /tere/ {print "-- Name: " $0}'
  run -At -c "select * from storage.buckets where id <> 'tere' order by id" \
          -c "select schemaname, tablename, policyname, cmd, roles, qual, with_check from pg_policies where policyname not like 'tere%' order by 1,2,3"
  pg_dump -d "$db" --data-only --exclude-table='public.tere_*' --exclude-table=storage.buckets | grep -v '^\\\(un\)\?restrict'
}

run -f "$here/supabase-mock.sql"
run -f "$tandem" > /dev/null
snapshot > /tmp/tandem-avant.txt
run -f "$here/../tere.sql" > /dev/null
run -f "$here/../tere.sql"
snapshot > /tmp/tandem-apres.txt
[ "$(wc -l < /tmp/tandem-avant.txt)" -gt 300 ] || { echo "Instantané de Tandem trop court, test invalide"; exit 1; }
diff /tmp/tandem-avant.txt /tmp/tandem-apres.txt && echo "Tandem est inchangé ($(wc -l < /tmp/tandem-avant.txt) lignes comparées)."
run -f "$here/rls-tere.sql" 2>&1 | grep -E "ok |ÉCHEC|ERROR|passées"
