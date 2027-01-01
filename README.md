# PARALLAX | The Fourth Shadow
CS 301 L — original starter baseline preserved in the accompanying Git bundle. See WINDOWS-COMMANDS.md for GitHub-first commands. See evidence requirements and master-prompt trackers for actual verification.

## Assessment stack (mandatory)
The exam explicitly requires Docker Compose: two NestJS APIs, NGINX, PostgreSQL, Redis, Prometheus, Grafana. No paid external service required. A GitHub-hosted runner can build and exercise the stack without Docker Desktop on the student PC, but it is temporary, not a permanent public website. Use an authorized local engine or remote Linux Docker runner for live demonstration.

From project folder in PowerShell:
    node scripts/setup.cjs
    docker compose up -d --build --wait
    docker compose ps

Open http://localhost:8080. Obtain role passwords privately from .env. Grafana: http://localhost:3100 (admin, GRAFANA_PASSWORD); Prometheus: http://localhost:9090. Database and Redis have no exposed public ports. Setup once. Never commit credentials.

    $env:BASE_URL="http://127.0.0.1:8080"
    node --env-file=.env scripts/integration.cjs
    node --env-file=.env scripts/policy-run.cjs twins orbit 0
    node --env-file=.env scripts/policy-run.cjs ferryman tide 1
    node --env-file=.env scripts/field.cjs data/premiere.json supplied-twins
    node --env-file=.env scripts/field.cjs data/encore.json supplied-ferryman
    npm.cmd ci
    npm.cmd run build
    npm.cmd test
    node scripts/replay.cjs exports/twins.json
    node scripts/replay.cjs exports/twins.json 2
    node scripts/certify.cjs data/orbit.json exports/orbit-policy.json
    node scripts/verify.cjs data/orbit.json data/model.json exports/orbit-policy.json

Use different IDs on reruns. Docker compose down retains data. Do NOT down -v assessed data. ops/verify-stack.sh runs actual integration, backup/restore, workload, outage and alert checking in an authorized Docker Bash environment.

## Optional UI-only profile, NOT the assessed PostgreSQL deployment
    npm.cmd ci
    npm.cmd run build
    npm.cmd test
    npm.cmd start
Open http://localhost:3000. Director/director-local, operator/operator-local, critic/critic-local. This inherited SQL.js development profile cannot demonstrate PostgreSQL/Redis, distributed operation or assessed deployment.

## API
POST /login {name,password}; Bearer token. GET /api/score, /api/show/:id?at=N, /analysis, /plan, /events. POST /api/show/:id/check?at=N {target,stall}. POST /api/show/:id {action,key,version,target? or stall? or score?/parent?}. POST /api/score/analyse and /concession {score}. GET /api/caretaker, /api/lighting, /api/lighting/predict. Director opens/queues/submits; operator records; critic publishes. Reuse same key only with identical accepted meaning. Postman collection and environment are in ops.

## Files
- src/stage.ts: validation, projections, simultaneous geometry, wall memory, adaptive minimax policy.
- src/revision.ts: increasing-cost edit search over attainable cue masks with lexicographic tie break.
- src/show.ts: phase machine; store.ts: PostgreSQL mapping, migrations, transactions, lock, durable journal, cache; main.ts: guard, routes, request tracing, worker plans.
- scripts/verify.cjs: independent transition/scoring and policy optimum verifier. scripts/challenges.cjs: reproducible challenges. npm run train and npm run evaluate.
- web: routed React Redux, version pin, role desks, clickable rays, previews, journal.
- evidence/engineering.md: work record, board stories, decisions, definition of done; attach actual PR/board/commit links.
- GitHub Actions: required checks, container scan, immutable registry image, staging and examination checks. The hosted jobs stop at completion. Optional self-hosted runner labelled parallax, private RELEASE_DIR containing .env and ENABLE_RELEASE=yes, deploys with ops/release.sh and rollback. Verify live release and rollback before claiming completion.
