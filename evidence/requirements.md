# Tracker A — Examination requirements (final audit)
✅ verified with provided evidence; ☑️ implemented, external verification/part of criterion remains; ⚠️ blocked or incomplete. No external release is claimed.
| ID | Page | Acceptance criterion | Status and actual evidence |
|---|---|---|---|
| R01 | 2 | Complete score validation, labelled home, unique pixels, geometry | ✅ domain tests / stage.ts |
| R02 | 2 | Three projections, ray inspection, placements distinct labels and sets | ✅ domain tests, challenges.json, stage-review.png |
| R03 | 2 | Two-frame wall, all beats, fresh/persistent/both, caretaker | ✅ domain tests, challenges and UI review |
| R04 | 3 | Simultaneous geometry, stall, exact adaptive guarantee, counts | ✅ domain and independent policy verifier |
| R05 | 3 | Private previews, expand branches, greedy/fixed strategy comparison | ☑️ implemented; comparison evidence, browser preview not comprehensively tested |
| R06 | 3–4 | Intact session split, 3 methods, Brier/bands, deployed predictions | ✅ model-training.json, PostgreSQL API test |
| R07 | 4 | Exact lexicographic worst pair and worst path, model comparison & metrics | ✅ independent results, strategy-comparison.json; heap sample not whole-process peak |
| R08 | 4 | Success/losing proof, independent verifier/optimality, tamper rejection | ✅ certificates + challenges; exhaustive independent solver |
| R09 | 5 | Minimum edits, immutable revision, both disputes | ☑️ exact search, 6 edits matinee; revision UX not fully verified |
| R10 | 5 | Role desks, two supplied and preferred performances, critic report | ✅ 4 actual PostgreSQL journals published at version 19; printable journal |
| R11 | 6 | Responsive routed Redux SPA, playback, polling and historical pin | ☑️ UI screenshot and browser journeys; all error paths not tested |
| R12 | 6 | Nest DI, guard, validated DTOs, HTTP status, Postman | ✅ 12 real PostgreSQL HTTP assertions (Postman import not tested) |
| R13 | 6 | PostgreSQL TypeORM, migrations, transaction, full replay key, locks | ✅ PostgreSQL lock/test evidence; upgrade from previous production DB pending |
| R14 | 6–7 | Journal independent replay, backup/restore, index plan, pending recovery | ☑️ real DB replay 5 shows + lock/index plan; separate backup restore script awaiting Docker |
| R15 | 7 | Compose 2 replicas NGINX PostgreSQL Redis Grafana Prometheus, cache | ☑️ config, Redis version keys + fallback; Compose/Redis unavailable in workspace |
| R16 | 7 | Monitoring dashboard/alerts/log tracing | ☑️ config and request ids; live Grafana/alert trigger pending |
| R17 | 7 | 100 warmups, 1000/20 workload, loss/recovery, evidence | ☑️ generator + outage scripts; measured two-replica run pending |
| R18 | 8 | Private repo baseline, Agile board, PR/review, engineering decisions | ☑️ bundle and story/decision record; student creates actual board and reviewed PR |
| R19 | 8 | 32+ cases, independent expected results, 3 browser journeys, real services | ☑️ 49 passing domain + 12 real PostgreSQL API assertions; 3 browser journeys passed on local profile; Redis integration pending |
| R20 | 8–9 | CI/CD, immutable registry, approvals, rollback, PDF, manifest, clean release | ☑️ workflow and commands provided; image digest, actual release and rollback external evidence pending |
