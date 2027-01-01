const { Client } = require("pg"),
  assert = require("node:assert/strict"),
  { opening, decide } = require("../dist/show");
(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const shows = (await db.query("SELECT * FROM show ORDER BY id")).rows,
      results = [];
    for (const show of shows) {
      const actual = JSON.parse(show.state),
        events = (
          await db.query(
            "SELECT * FROM decision WHERE show=$1 ORDER BY version",
            [show.id],
          )
        ).rows;
      let s = opening(actual.score, actual.model);
      for (const e of events) {
        s = decide(s, JSON.parse(e.command), e.actor);
        try {
          assert.deepEqual(s, JSON.parse(e.snapshot));
        } catch {
          throw Error(show.id + " divergence at " + e.version);
        }
      }
      assert.deepEqual(s, actual);
      results.push({ show: show.id, version: s.version, phase: s.phase });
    }
    console.log(JSON.stringify({ verified: results.length, results }, null, 2));
  } finally {
    await db.end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
