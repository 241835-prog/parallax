const assert = require("node:assert/strict"),
  { request, login } = require("./rehearsal.cjs");
const base = process.env.BASE_URL || "http://127.0.0.1:8080";
async function raw(path, token, body) {
  const r = await fetch(base + "/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  return {
    status: r.status,
    value: await r.json(),
    node: r.headers.get("x-node"),
    request: r.headers.get("x-request-id"),
  };
}
(async () => {
  const d = await login("director"),
    o = await login("operator"),
    c = await login("critic"),
    id = "integration-" + Date.now(),
    path = "api/show/" + id;
  const results = [];
  async function check(label, fn) {
    await fn();
    results.push(label);
  }
  await check("anonymous forbidden", async () =>
    assert.equal((await raw(path, "")).status, 401),
  );
  await check("wrong role forbidden", async () =>
    assert.equal(
      (await raw(path, c, { action: "open", version: 0, key: "a" })).status,
      403,
    ),
  );
  await check("unknown DTO field refused", async () =>
    assert.equal(
      (await raw(path, d, { action: "open", version: 0, key: "a", evil: true }))
        .status,
      400,
    ),
  );
  const cmd = { action: "open", version: 0, key: "a" };
  await check("concurrent identical opens replay", async () => {
    const both = await Promise.all([raw(path, d, cmd), raw(path, d, cmd)]);
    assert.ok(both.every((r) => r.status === 201));
    assert.deepEqual(both[0].value, both[1].value);
  });
  await check("distinct concurrent commands conflict", async () => {
    const p = await request(path + "/plan", d),
      q = { action: "queue", version: 1, target: p.plan.target };
    const both = await Promise.all([
      raw(path, d, { ...q, key: "q1" }),
      raw(path, d, { ...q, key: "q2" }),
    ]);
    assert.deepEqual(both.map((x) => x.status).sort(), [201, 409]);
  });
  await check("pending pinned history", async () =>
    assert.equal((await request(path + "?at=2", c)).phase, "Pending"),
  );
  await check("record and original replay", async () => {
    let r = await raw(path, o, {
      action: "record",
      version: 2,
      key: "r",
      stall: -1,
    });
    assert.equal(r.status, 201);
    const old = await raw(path, d, cmd);
    assert.equal(old.value.version, 1);
  });
  await check("changed meaning same key refused", async () =>
    assert.equal((await raw(path, d, { ...cmd, version: 3 })).status, 409),
  );
  await check("history independent of cached latest", async () => {
    const p = await request(path + "?at=2", c),
      l = await request(path, c);
    assert.equal(p.version, 2);
    assert.equal(l.version, 3);
  });
  await check("version beyond latest refused", async () =>
    assert.equal((await raw(path + "?at=9", c)).status, 400),
  );
  await check("journal ordered unique", async () =>
    assert.deepEqual(
      (await request(path + "/events", c)).map((x) => x.version),
      [1, 2, 3],
    ),
  );
  await check("predict equals offline", async () => {
    const r = await request(
      "api/lighting/predict?contrast=60&focus=80&haze=10",
      c,
    );
    const expected = require("./verify.cjs").probability(
      require("../data/model.json"),
      60,
      80,
      10,
    );
    assert.ok(Math.abs(r.probability - expected) < 1e-12);
  });
  console.log(JSON.stringify({ passed: results.length, results }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
