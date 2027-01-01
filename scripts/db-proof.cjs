const { Client } = require("pg"),
  assert = require("node:assert/strict");
(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error("DATABASE_URL required");
  const a = new Client({ connectionString: url }),
    b = new Client({ connectionString: url });
  await Promise.all([a.connect(), b.connect()]);
  let report = {};
  try {
    await a.query("BEGIN");
    await a.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["lock-proof"]);
    await b.query("BEGIN");
    await b.query("SET LOCAL lock_timeout='350ms'");
    const before = performance.now();
    try {
      await b.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        "lock-proof",
      ]);
      throw Error("Expected timeout");
    } catch (e) {
      assert.equal(e.code, "55P03");
      report.sameShow = { waitMs: performance.now() - before, code: e.code };
    }
    await b.query("ROLLBACK");
    await b.query("BEGIN");
    const t = performance.now();
    await b.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "unrelated-proof",
    ]);
    report.unrelatedMs = performance.now() - t;
    await b.query("COMMIT");
    await a.query("COMMIT");
    await a.query(
      "CREATE TEMP TABLE proof_history (show text,version int,snapshot text,PRIMARY KEY(show,version))",
    );
    await a.query(
      "INSERT INTO proof_history SELECT 'show-'||(i%500),i/500,'synthetic' FROM generate_series(1,20000) i",
    );
    await a.query("ANALYZE proof_history");
    const plan = await a.query(
      "EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT * FROM proof_history WHERE show='show-42' ORDER BY version",
    );
    report.queryPlan = plan.rows;
    report.syntheticRows = 20000;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await Promise.all([a.end(), b.end()]);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
