#!/usr/bin/env bash
set -euo pipefail
export BASE_URL=http://127.0.0.1:8080
mkdir -p exports
node --env-file=.env scripts/integration.cjs | tee exports/integration.json
node --env-file=.env scripts/policy-run.cjs policy-twins orbit 0 | tee exports/policy-twins-result.json
node --env-file=.env scripts/policy-run.cjs policy-ferryman tide 1 | tee exports/policy-ferryman-result.json
node --env-file=.env scripts/field.cjs data/premiere.json supplied-twins
node --env-file=.env scripts/field.cjs data/encore.json supplied-ferryman
node --env-file=.env scripts/replay.cjs exports/policy-twins.json > exports/replay-twins.json
docker compose exec -T east node scripts/db-proof.cjs > exports/db-locks-query-plan.json
docker compose exec -T east node scripts/db-replay.cjs > exports/db-replay-original.json
docker compose --profile restore up -d --wait restore-db
docker compose exec -T db pg_dump -U stage -d stage | docker compose exec -T restore-db psql -v ON_ERROR_STOP=1 -U stage -d stage > exports/restore.log
docker compose exec -T east sh -c 'DATABASE_URL="$(printf "%s" "$DATABASE_URL" | sed s/@db:/@restore-db:/)" node scripts/db-replay.cjs' > exports/db-replay-restored.json
diff exports/db-replay-original.json exports/db-replay-restored.json
# Healthy run and same seeded interrupted request mix.
node --env-file=.env scripts/load.cjs healthy
docker compose stop west
node --env-file=.env scripts/load.cjs interrupted
sleep 20
curl -fsS http://127.0.0.1:9090/api/v1/alerts > exports/alerts.json
docker compose start west
docker compose exec -T edge nginx -s reload
docker compose ps > exports/compose-ps.txt
curl -fsS http://127.0.0.1:8080/health > exports/recovery-health.json
# Cache outage must not stop decisions.
docker compose stop cache
node --env-file=.env scripts/integration.cjs > exports/cache-outage-tests.json
docker compose start cache
docker compose logs --no-color east west > exports/api-logs.txt
