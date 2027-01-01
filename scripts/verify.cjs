// Independent verifier: deliberately does not import dist/stage, planner or scoring functions.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const xyz = (n) => [n % 3, ((n - (n % 3)) / 3) % 3, n >= 9 ? 1 : 0];
const dist = (a, b) =>
  xyz(a)
    .map((x, i) => Math.abs(x - xyz(b)[i]))
    .reduce((x, y) => x + y, 0);
const masks = (a) => {
  const o = [new Set(), new Set(), new Set(), new Set()];
  for (const n of a) {
    const [x, y, z] = xyz(n);
    [x + 3 * z, y + 3 * z, x + 3 * y, x + y + 5 * z].forEach((v, k) =>
      o[k].add(v),
    );
  }
  return o;
};
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const cmp = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};
function geom(sc, a, b) {
  if (
    !Array.isArray(b) ||
    a.length !== b.length ||
    new Set(b).size !== b.length ||
    b.some(
      (n, i) =>
        !Number.isInteger(n) ||
        n < 0 ||
        n > 17 ||
        sc.blocked.includes(n) ||
        dist(n, a[i]) > 1,
    ) ||
    b.filter((n, i) => n !== a[i]).length > 2
  )
    return false;
  // Axis-aligned unit segments by integer coordinates can only collide at endpoints or shared midpoint.
  const middle = a.map((n, i) =>
    xyz(n)
      .map((v, j) => v + xyz(b[i])[j])
      .join(":"),
  );
  return new Set(middle).size === middle.length;
}
function probability(m, c, f, h) {
  if (m.constant !== undefined) return m.constant;
  if (m.bins) {
    const k = [
      Math.min(4, Math.floor(c / 20)),
      Math.min(4, Math.floor(f / 25)),
      Math.min(2, Math.floor(h / 9)),
    ].join(":");
    return m.bins[k] ?? m.fallback;
  }
  let z = m.w[0] + (m.w[1] * c) / 100 + (m.w[2] * f) / 100 + (m.w[3] * h) / 25;
  return 1 / (1 + Math.exp(-z));
}
const key = (tick, a, used) => tick + "|" + a.join(",") + "|" + Number(used);
const branches = (a, b, used) => [
  -1,
  ...(used ? [] : a.map((v, i) => (v === b[i] ? -1 : i)).filter((i) => i >= 0)),
];
function step(sc, m, tick, a, used, target, outcome) {
  if (
    tick >= sc.haze.length ||
    !geom(sc, a, target) ||
    !branches(a, target, used).includes(outcome)
  )
    return null;
  const b = target.map((n, i) => (i === outcome ? a[i] : n));
  if (!geom(sc, a, b)) return null;
  const old = masks(a),
    fresh = masks(b),
    visible = new Set([...old[3], ...fresh[3]]);
  if (sc.seal.every((p) => visible.has(p))) return null;
  const cue = sc.cues.find((c) => c.tick === tick + 1);
  if (
    cue &&
    cue.masks.some(
      (ps, i) =>
        ps.length !== fresh[i].size || ps.some((p) => !fresh[i].has(p)),
    )
  )
    return null;
  if (tick + 1 === sc.haze.length && !equal(b, sc.home)) return null;
  const energy = target.reduce(
    (sum, n, i) => sum + (n === a[i] ? 0 : xyz(n)[2] === xyz(a[i])[2] ? 1 : 2),
    0,
  );
  const loss = Math.floor(
    1000 *
      (1 -
        probability(
          m,
          fresh[3].size * 20,
          100 - 20 * b.filter((n, i) => n !== a[i]).length,
          sc.haze[tick],
        )) +
      0.5,
  );
  return {
    tick: tick + 1,
    a: b,
    used: used || outcome >= 0,
    pair: [energy, loss],
    key: key(tick + 1, b, used || outcome >= 0),
  };
}
function targets(sc, a) {
  const all = [];
  function recur(b, m) {
    const i = b.length;
    if (i === a.length) {
      if (geom(sc, a, b)) all.push(b);
      return;
    }
    for (let n = 0; n < 18; n++)
      if (
        !sc.blocked.includes(n) &&
        !b.includes(n) &&
        dist(a[i], n) <= 1 &&
        m + Number(n !== a[i]) <= 2
      )
        recur([...b, n], m + Number(n !== a[i]));
  }
  recur([], 0);
  return all;
}
function solver(sc, m) {
  const memo = new Map(),
    cache = new Map();
  function solve(tick, a, used) {
    const k = key(tick, a, used);
    if (memo.has(k)) return memo.get(k);
    if (tick === sc.haze.length)
      return equal(a, sc.home) ? { value: [0, 0], target: [] } : null;
    if (
      a.reduce((s, n, i) => s + dist(n, sc.home[i]), 0) >
      2 * (sc.haze.length - tick)
    ) {
      memo.set(k, null);
      return null;
    }
    let best = null;
    const g = a.join(",");
    if (!cache.has(g)) cache.set(g, targets(sc, a));
    for (const target of cache.get(g)) {
      let worst = [0, 0],
        valid = true;
      for (const o of branches(a, target, used)) {
        const n = step(sc, m, tick, a, used, target, o);
        if (!n) {
          valid = false;
          break;
        }
        const v = solve(n.tick, n.a, n.used);
        if (!v) {
          valid = false;
          break;
        }
        const pair = [n.pair[0] + v.value[0], n.pair[1] + v.value[1]];
        if (cmp(pair, worst) > 0) worst = pair;
      }
      if (valid && (!best || cmp(worst, best.value) < 0))
        best = { value: worst, target };
    }
    memo.set(k, best);
    return best;
  }
  return {
    solve,
    memo,
    opening: () =>
      sc.seal.every((p) => masks(sc.home)[3].has(p))
        ? null
        : solve(0, sc.home, false),
  };
}
function verify(sc, m, cert, optimal = true) {
  const root = key(0, sc.home, false),
    ind = solver(sc, m);
  if (cert.root !== root) throw Error("Incorrect root");
  if (!cert.plan) {
    if (ind.opening()) throw Error("False impossibility");
    if (cert.failure) verifyFailure(sc, m, cert.failure);
    return { valid: true, feasible: false, independentStates: ind.memo.size };
  }
  if (sc.seal.every((p) => masks(sc.home)[3].has(p)))
    throw Error("Opening seal breach");
  const visited = new Set(),
    active = new Set();
  function walk(tick, a, used) {
    const k = key(tick, a, used);
    if (active.has(k)) throw Error("Cycle " + k);
    if (visited.has(k)) return cert.policy[k].value;
    const e = cert.policy[k];
    if (!e) throw Error("Absent state " + k);
    active.add(k);
    let value = [0, 0];
    if (tick === sc.haze.length) {
      if (!equal(a, sc.home) || e.branches.length || e.target.length)
        throw Error("Invalid terminal " + k);
    } else {
      const os = branches(a, e.target, used);
      if (
        e.branches.length !== os.length ||
        new Set(e.branches.map((b) => b.outcome)).size !== os.length
      )
        throw Error("Absent/duplicate outcomes " + k);
      for (const o of os) {
        const b = e.branches.find((b) => b.outcome === o),
          n = step(sc, m, tick, a, used, e.target, o);
        if (!b || !n || b.next !== n.key || !equal(b.immediate, n.pair))
          throw Error("Invalid transition " + k + " outcome " + o);
        const v = walk(n.tick, n.a, n.used),
          total = [n.pair[0] + v[0], n.pair[1] + v[1]];
        if (!equal(b.total, total)) throw Error("Wrong branch cost " + k);
        if (cmp(total, value) > 0) value = total;
      }
    }
    if (!equal(e.value, value)) throw Error("Wrong value " + k);
    if (optimal) {
      const expected = ind.solve(tick, a, used);
      if (
        !expected ||
        !equal(expected.value, value) ||
        !equal(expected.target, e.target)
      )
        throw Error("Suboptimal state " + k);
    }
    active.delete(k);
    visited.add(k);
    return value;
  }
  const value = walk(0, sc.home, false);
  if (!equal(value, cert.plan.value)) throw Error("Wrong root pair");
  if (Object.keys(cert.policy).length !== visited.size)
    throw Error("Unreachable policy claims");
  let k = root,
    total = [0, 0];
  for (const b of cert.plan.worst) {
    const e = cert.policy[k],
      edge = e.branches.find((x) => x.outcome === b.outcome);
    if (!edge || b.state !== k || b.next !== edge.next)
      throw Error("Invalid worst path");
    total = [total[0] + edge.immediate[0], total[1] + edge.immediate[1]];
    k = edge.next;
  }
  if (cert.policy[k].branches.length || !equal(total, value))
    throw Error("Worst path does not attain root value");
  return {
    valid: true,
    feasible: true,
    value,
    policyStates: visited.size,
    independentStates: ind.memo.size,
  };
}
function failure(sc, m) {
  const ind = solver(sc, m);
  if (ind.opening()) throw Error("Feasible");
  const graph = {};
  function walk(tick, a, used) {
    const k = key(tick, a, used);
    if (graph[k]) return k;
    const entry = (graph[k] = {
      state: { tick, cells: a, used },
      instructions: [],
    });
    if (tick === 0 && sc.seal.every((p) => masks(a)[3].has(p))) {
      entry.violation = "Opening seal";
      return k;
    }
    if (tick === sc.haze.length) {
      entry.violation = "Closing pose";
      return k;
    }
    for (const target of targets(sc, a)) {
      let witness;
      for (const outcome of branches(a, target, used)) {
        const n = step(sc, m, tick, a, used, target, outcome);
        if (!n) {
          witness = {
            target,
            outcome,
            violation: "Illegal realised transition, wall, cue or closing pose",
          };
          break;
        }
        if (!ind.solve(n.tick, n.a, n.used)) {
          witness = { target, outcome, next: walk(n.tick, n.a, n.used) };
          break;
        }
      }
      if (!witness) throw Error("Missing witness");
      entry.instructions.push(witness);
    }
    return k;
  }
  return { root: walk(0, sc.home, false), graph };
}
function verifyFailure(sc, m, proof) {
  const seen = new Set(),
    active = new Set(),
    root = key(0, sc.home, false);
  if (proof.root !== root) throw Error("Failure root mismatch");
  function walk(tick, a, used) {
    const k = key(tick, a, used);
    if (active.has(k)) throw Error("Failure cycle");
    if (seen.has(k)) return;
    const e = proof.graph[k];
    if (!e) throw Error("Missing losing node " + k);
    active.add(k);
    if (tick === 0 && sc.seal.every((p) => masks(a)[3].has(p))) {
      if (e.violation !== "Opening seal")
        throw Error("Wrong opening violation");
    } else if (tick === sc.haze.length) {
      if (equal(a, sc.home) || !e.violation)
        throw Error("False terminal violation");
    } else {
      const opts = targets(sc, a);
      if (e.instructions.length !== opts.length)
        throw Error("Missing losing instruction " + k);
      for (const t of opts) {
        const matching = e.instructions.filter((x) => equal(x.target, t));
        if (matching.length !== 1)
          throw Error("Duplicate or absent instruction");
        const w = matching[0];
        if (!branches(a, t, used).includes(w.outcome))
          throw Error("Invalid witness outcome");
        const n = step(sc, m, tick, a, used, t, w.outcome);
        if (n) {
          if (w.next !== n.key) throw Error("Invalid losing edge");
          walk(n.tick, n.a, n.used);
        } else if (!w.violation) throw Error("Missing immediate violation");
      }
    }
    active.delete(k);
    seen.add(k);
  }
  walk(0, sc.home, false);
  if (seen.size !== Object.keys(proof.graph).length)
    throw Error("Unreachable losing claim");
  return true;
}
module.exports = { verify, solver, failure, verifyFailure, step, probability };
if (require.main === module) {
  const [s, m, c] = process.argv.slice(2);
  try {
    console.log(
      JSON.stringify(
        verify(
          JSON.parse(fs.readFileSync(s)),
          JSON.parse(fs.readFileSync(m)),
          JSON.parse(fs.readFileSync(c)),
        ),
        null,
        2,
      ),
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
