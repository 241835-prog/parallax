const fs = require("node:fs"),
  os = require("node:os"),
  { login } = require("./rehearsal.cjs");
const base = process.env.BASE_URL || "http://127.0.0.1:8080",
  run = process.argv[2] || "healthy",
  prefix = "load-" + run + "-" + Date.now(),
  seed = 241835;
async function runLoad() {
  const director = await login("director"),
    critic = await login("critic"),
    records = [],
    start = Date.now();
  async function call(id, body, token) {
    const t = performance.now();
    try {
      const r = await fetch(base + "/api/show/" + id, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
      const text = await r.text();
      return {
        status: r.status,
        ms: performance.now() - t,
        node: r.headers.get("x-node"),
        rid: r.headers.get("x-request-id"),
        show: id,
        key: body?.key,
        kind: body ? "decision" : "read",
        version: r.ok ? JSON.parse(text).version : null,
        at: new Date().toISOString(),
      };
    } catch (e) {
      return {
        status: 0,
        ms: performance.now() - t,
        show: id,
        key: body?.key,
        kind: body ? "decision" : "read",
        error: e.message,
        at: new Date().toISOString(),
      };
    }
  }
  const warmId = prefix + "-warm";
  await call(warmId, { action: "open", key: "warm", version: 0 }, director);
  for (let i = 0; i < 100; i++) await call(warmId, null, critic);
  let cursor = 0;
  const t = performance.now();
  await Promise.all(
    Array.from({ length: 20 }, async () => {
      while (cursor < 1000) {
        const i = cursor++,
          decision = i % 10 === 0,
          id = decision ? prefix + "-" + i : warmId;
        records.push(
          await call(
            id,
            decision
              ? { action: "open", version: 0, key: "k-" + seed + "-" + i }
              : null,
            decision ? director : critic,
          ),
        );
      }
    }),
  );
  const elapsed = performance.now() - t,
    ok = records.filter((r) => r.status >= 200 && r.status < 300),
    reads = ok
      .filter((r) => r.kind === "read")
      .map((r) => r.ms)
      .sort((a, b) => a - b),
    q = (p) => reads[Math.ceil(p * reads.length) - 1] ?? null,
    failures = records.filter((r) => r.status < 200 || r.status >= 300),
    decisions = records.filter((r) => r.kind === "decision"),
    reconciliation = [];
  for (const d of decisions) {
    try {
      const r = await fetch(base + "/api/show/" + d.show + "/events", {
          headers: { Authorization: "Bearer " + critic },
        }),
        events = await r.json();
      reconciliation.push({
        key: d.key,
        ack: d.status === 201,
        found: r.ok && events.some((e) => e.key === d.key),
      });
    } catch (e) {
      reconciliation.push({
        key: d.key,
        ack: d.status === 201,
        error: e.message,
      });
    }
  }
  const report = {
    run,
    seed,
    start: new Date(start).toISOString(),
    hardware: {
      cpu: os.cpus()[0]?.model,
      cores: os.cpus().length,
      memory: os.totalmem(),
    },
    mix: { reads: 900, decisions: 100 },
    elapsedMs: elapsed,
    throughput: 1000 / (elapsed / 1000),
    p50: q(0.5),
    p95: q(0.95),
    success: ok.length,
    conflicts: failures.filter((r) => r.status === 409).length,
    unexpected: failures.filter((r) => r.status !== 409).length,
    instances: records.reduce(
      (a, r) => (
        (a[r.node ?? "unanswered"] = (a[r.node ?? "unanswered"] || 0) + 1),
        a
      ),
      {},
    ),
    reconciliation,
    records,
  };
  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync(
    "exports/load-" + run + ".json",
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify(
      { ...report, records: undefined, reconciliation: undefined },
      null,
      2,
    ),
  );
}
runLoad().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
