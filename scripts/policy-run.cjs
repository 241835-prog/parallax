const fs = require("node:fs"),
  { request, login } = require("./rehearsal.cjs"),
  assert = require("node:assert/strict");
(async () => {
  const id = process.argv[2] || "policy-" + Date.now(),
    which = process.argv[3] || "orbit",
    outcome = Number(process.argv[4] ?? -1),
    sc = require("../data/" + which + ".json"),
    tokens = {
      director: await login("director"),
      operator: await login("operator"),
      critic: await login("critic"),
    },
    path = "api/show/" + id;
  let s = await request(path, tokens.director);
  const send = async (action, extra = {}, role = "director") =>
    (s = await request(path, tokens[role], {
      action,
      key: crypto.randomUUID(),
      version: s.version,
      ...extra,
    }));
  await send("open", { score: sc });
  while (s.tick < sc.haze.length) {
    const p = await request(path + "/plan", tokens.director);
    assert.ok(p.plan);
    await send("queue", { target: p.plan.target });
    const stall =
      !s.fault && outcome >= 0 && s.pending[outcome] !== s.cells[outcome]
        ? outcome
        : -1;
    await send("record", { stall }, "operator");
  }
  await send("submit");
  await send("publish", {}, "critic");
  const events = await request(path + "/events", tokens.critic);
  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync("exports/" + id + ".json", JSON.stringify(events, null, 2));
  console.log(
    JSON.stringify({
      id,
      phase: s.phase,
      version: s.version,
      energy: s.energy,
      loss: s.loss,
      preferred: s.preferred,
    }),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
