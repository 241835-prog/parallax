# Operational evidence guide
## Cache and locks
Every latest request reads authoritative show version in PostgreSQL. Redis key show:<id>:v<version>, 60s TTL, positive versions only; committed new version gets a new key (old immutable history remains readable), no stale-latest race. Redis errors fall back to PostgreSQL. With DB unavailable, health/requests fail; an unopened show is returned as version zero only when DB lookup successfully returns no row.
Transaction order: per-show advisory transaction lock, then existing show row lock, compare full validated key and actor, check version, write state and journal together. Advisory locks serialize a missing row; unrelated ids normally proceed (rare hash collision possible). Tests use separate connections and 350ms bound.
Index: unique (show,version) supports ordered history and exact version reads; unique (show,key) protects key identity. The synthetic 20k-row proof uses same composite key, captured Bitmap Index Scan and sort; index costs storage and extra writes per event.

## Network incident steps
On authorized Docker host run bash ops/verify-stack.sh in an isolated Compose project. It records 100 warmups, 1000 operations/20 clients/100 decisions, p50/p95 success read timings, reconciliation, replica stop/restore, alert API and cache outage.
Redundancy alert: sum(up)<2 for 15s. Inspect Compose ps, /health, Prometheus instance and journal; first restore west and reload edge; recovery both targets up and traffic on both.
Degraded GET p95 > 0.5s for 30s. Inspect HTTP histogram, Redis hit/miss, DB waits and CPU; first identify bottleneck, restore healthy replica and compare repeated workload; recovery normal p95 and failures. No unmeasured incident figures claimed.
Backup: script uses pg_dump and distinct restore-db service and compares independent replay. Run only in fresh isolated stack. Do not destroy assessed database.

## Release
GitHub checks build and tests, dependency audit and image scan. A failed check blocks publish. Verify Actions run, registry digest, staging and examination environment review and authenticated result. Hosted jobs shut down after evidence capture. An authorized self-hosted runner can use private RELEASE_DIR/.env, scoped registry credentials and protected live-lab environment, ENABLE_RELEASE=yes. ops/release.sh stores digest and rolls back to previous on failed launch. Demonstrate a deliberately invalid image in isolated environment and restore prior digest; retain actual application version and persisted journal. Record real release SHA, digest, PR link, board issue, CI checks, rollback and deployment evidence separately.
