#!/usr/bin/env bash
# Joue tous les parcours sur trois files séparées (base, API et serveur web chacune).
# À lancer après e2e/preparer.sh.
set -uo pipefail
cd "$(dirname "$0")/.."
export PSQLRC=/dev/null
n=3
for k in $(seq 0 $((n - 1))); do
  psql -q -d postgres -c "drop database if exists tere_e2e_$k with (force)" -c "create database tere_e2e_$k template tere_e2e" 2> /dev/null || exit 1
done
pids=()
for k in $(seq 0 $((n - 1))); do
  FILE=$k/$n TERE_E2E_DB=tere_e2e_$k API_PORT=$((54321 + k)) WEB_PORT=$((8099 + k)) node e2e/parcours.mjs & pids+=($!)
done
code=0
for p in "${pids[@]}"; do wait "$p" || code=1; done
exit $code
