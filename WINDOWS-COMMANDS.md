# GitHub account: 241835-prog — direct deployment commands

Step 1: Extract ZIP. Open PowerShell (non-admin) in the extracted folder that contains Parallax and parallax-history.bundle.
Step 2: Run git --version, node --version, npm.cmd --version. For assessed live stack check docker --version, docker compose version, docker info. GitHub hosted verification needs no local Docker Desktop.
Step 3: Browser: create EMPTY PRIVATE repository parallax at https://github.com/new. No README/license/gitignore. Under Settings → Environments create staging and examination (authorized approval if available); optional live-lab. Create GitHub Project from evidence/engineering.md stories.
Step 4: PowerShell in extracted folder:
    git clone -b solution .\parallax-history.bundle parallax-repo
    cd parallax-repo
    git branch main origin/main
    git remote set-url origin https://github.com/241835-prog/parallax.git
    git push -u origin main
    git push -u origin solution
Sign into Git Credential Manager/browser if requested. Never share credentials. Open PR solution → main, actual review/checks, merge only if passed. Baseline push may trigger old starter workflow; final release is merged solution. Open Actions for final digest/artifacts and staging/examination approval. Required scan/check failure blocks promotion; inspect logs, do not bypass. Hosted runners are temporary, not a live public URL.
Step 5: For required live Compose use authorized lab engine or remote runner. In parallax-repo:
    git switch main
    git pull --ff-only origin main
    node scripts/setup.cjs
    docker compose up -d --build --wait
    docker compose ps
Open http://localhost:8080. If no engine, ask authorized lab support; do not bypass restrictions.
Step 6: Privately view passwords with Get-Content .env. Separate browser profiles, same show name exam-demo: Director open → recommend → queue; Operator record/stall; repeat through beat 8; Director submit; Critic publish. Score editor for revised show, Policy for certificate.
Step 7: Run README verification commands and download actual Actions artifacts, PDF report, source and tests. Rename final submission ZIP to roll number (assumed 241835; confirm). Exclude secrets, dependency folders and generated builds.
Step 8: If Docker blocked, optional UI demo only: npm.cmd ci; npm.cmd run build; npm.cmd start; http://localhost:3000. Not PostgreSQL assessment.
