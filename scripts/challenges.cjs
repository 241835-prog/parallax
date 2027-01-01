const fs = require("node:fs"),
  {
    scores,
    planner,
    model,
    caretaker,
    placements,
    greedy,
  } = require("../dist/stage"),
  { concession } = require("../dist/revision"),
  { verify, failure } = require("./verify.cjs");
const r = (sc) => ({
  score: sc,
  model,
  cells: sc.home,
  tick: 0,
  energy: 0,
  loss: 0,
  fault: false,
});
const mat = structuredClone(scores.orbit);
mat.cues[0].tick = 1;
const alt = structuredClone(scores.tide);
alt.cues[0].masks[0].push(5);
const report = { caretaker: caretaker(), cases: {} };
for (const [name, sc] of Object.entries({
  ...scores,
  matinee: mat,
  ferrymanRevision: alt,
})) {
  const plan = planner(r(sc));
  if (!plan.plan) plan.failure = failure(sc, model);
  const verification = verify(sc, model, plan);
  report.cases[name] = {
    score: sc,
    placements: sc.cues.map((c) => ({
      tick: c.tick,
      setCount: placements(sc, c).setCount,
      assignmentCount: placements(sc, c).assignmentCount,
    })),
    guarantee: plan.plan?.value ?? null,
    uninterrupted: planner(r(sc), true).plan?.value ?? null,
    verification,
    greedy: greedy(r(sc)),
  };
  if (plan.plan) {
    const corrupt = structuredClone(plan);
    corrupt.policy[corrupt.root].branches.pop();
    try {
      verify(sc, model, corrupt);
    } catch (e) {
      report.cases[name].alteredCertificateRejected = e.message;
    }
  }
  if (name === "matinee") {
    report.cases[name].concession = concession(sc);
    const proof = failure(sc, model);
    fs.writeFileSync("evidence/matinee-failure.json", JSON.stringify(proof));
  }
  fs.writeFileSync(
    "evidence/" + name + "-certificate.json",
    JSON.stringify(plan),
  );
}
fs.writeFileSync("evidence/challenges.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.cases, null, 2));
