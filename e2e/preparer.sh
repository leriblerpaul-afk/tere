#!/usr/bin/env bash
# Prépare la base des parcours (Tandem + Tere) et construit la web app branchée dessus.
# Usage : bash e2e/preparer.sh <schema.sql de Tandem> [--sans-build]
set -euo pipefail
tandem="${1:?chemin du schema.sql de Tandem}"
cd "$(dirname "$0")/.."
db="${TERE_E2E_DB:-tere_e2e}"
export PSQLRC=/dev/null PGOPTIONS='-c client_min_messages=error'
psql -q -d postgres -c "drop database if exists $db with (force)" -c "create database $db"
for f in supabase/tests/supabase-mock.sql "$tandem" supabase/tere.sql; do psql -v ON_ERROR_STOP=1 -q -d "$db" -f "$f" > /dev/null; done
[ "${2:-}" = "--sans-build" ] && exit 0
EXPO_PUBLIC_SUPABASE_URL="http://localhost:${API_PORT:-54321}" EXPO_PUBLIC_SUPABASE_KEY=cle-publique-de-test-locale npm run build:web
