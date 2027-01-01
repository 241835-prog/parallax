const fs = require("node:fs"),
  {
    scores,
    model,
    planner,
    recommend,
    preview,
    outcomes,
    greedy,
  } = require("../dist/stage");
const root = (sc, m = model) => ({
  score: sc,
  model: m,
  tick: 0,
  cells: sc.home,
  energy: 0,
  loss: 0,
  fault: false,
});
function fixed(sc, commands) {
  const targets = commands
      .filter((c) => c.action === "queue")
      .map((c) => c.target),
    traces = [];
  function walk(s, trace) {
    if (s.tick === targets.length) {
      traces.push({ trace, success: true });
      return;
    }
    const t = targets[s.tick];
    for (const o of outcomes(s, t)) {
      const r = preview(s, t, o),
        step = {
          beat: s.tick + 1,
          target: t,
          outcome: o,
          realised: r.realised,
          reason: r.reason,
        };
      if (!r.frame) traces.push({ trace: [...trace, step], success: false });
      else walk(r.frame, [...trace, step]);
    }
  }
  walk(root(sc), []);
  const uninterrupted = traces.find((t) =>
    t.trace.every((s) => s.outcome === -1),
  );
  return {
    traces,
    uninterrupted,
    allGuaranteed: traces.every((t) => t.success),
  };
}
function comparison(sc, commands) {
  const staticResult = fixed(sc, commands),
    p = planner(root(sc));
  let divergence = null;
  for (const trace of staticResult.traces) {
    let s = root(sc);
    for (const step of trace.trace) {
      const a = recommend(s).plan?.target;
      if (JSON.stringify(step.target) !== JSON.stringify(a)) {
        if (!divergence || step.beat < divergence.beat)
          divergence = {
            beat: step.beat,
            fixed: step.target,
            adaptive: a ?? null,
            history: trace.trace.slice(0, step.beat - 1),
          };
        break;
      }
      const n = preview(s, step.target, step.outcome).frame;
      if (!n) break;
      s = n;
    }
  }
  let s = root(sc),
    greedyTrace = [];
  while (s.tick < sc.haze.length) {
    const g = greedy(s);
    if (!g.target) break;
    const r = preview(s, g.target, -1);
    greedyTrace.push({ beat: s.tick + 1, ...g, reason: r.reason });
    if (!r.frame) break;
    s = r.frame;
  }
  const models = require("../data/models.json").map((m) => {
    const r = planner(root(sc, m));
    return {
      model: m.version,
      value: r.plan?.value,
      target: r.plan?.target,
      worst: r.plan?.worst,
    };
  });
  const observed = commands
      .filter((c) => c.action === "record")
      .map((c) => c.stall),
    actual = [];
  s = root(sc);
  for (const [i, t] of commands
    .filter((c) => c.action === "queue")
    .map((c) => c.target)
    .entries()) {
    const p = preview(s, t, observed[i]);
    actual.push({
      beat: i + 1,
      pose: p.realised,
      reason: p.reason,
      fault: p.actualFrame?.fault,
    });
    if (!p.frame) break;
    s = p.frame;
  }
  const un = staticResult.uninterrupted?.trace ?? [],
    first = actual.findIndex(
      (a, i) => JSON.stringify(a.pose) !== JSON.stringify(un[i]?.realised),
    ),
    rejoin =
      first < 0
        ? -1
        : actual.findIndex(
            (a, i) =>
              i > first &&
              JSON.stringify(a.pose) === JSON.stringify(un[i]?.realised),
          );
  return {
    staticResult,
    preferred: p.plan,
    divergence:
      divergence ?? "No differing instruction along valid fixed traces",
    greedyTrace,
    models,
    actual,
    firstDivergence: first < 0 ? null : first + 1,
    firstRejoin: rejoin < 0 ? null : rejoin + 1,
  };
}
const result = {
  orbit: comparison(scores.orbit, require("../data/premiere.json")),
  tide: comparison(scores.tide, require("../data/encore.json")),
};
fs.writeFileSync(
  "evidence/strategy-comparison.json",
  JSON.stringify(result, null, 2),
);
console.log("Comparison written");
