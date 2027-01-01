import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const data = (name: string) =>
  JSON.parse(readFileSync("data/" + name + ".json", "utf8"));
export type Cue = { tick: number; masks: number[][] };
export type Score = {
  title: string;
  home: number[];
  blocked: number[];
  seal: number[];
  haze: number[];
  cues: Cue[];
};
export type Model = {
  version: string;
  w?: number[];
  constant?: number;
  bins?: Record<string, number>;
  fallback?: number;
};
export type Pair = [number, number];
export type Position = {
  cells: number[];
  tick: number;
  energy: number;
  loss: number;
  fault: boolean;
  previous?: number[];
  score?: Score;
  model?: Model;
};
const unique = (a: number[]) => Array.from(new Set(a)).sort((a, b) => a - b);
const eq = (a: number[], b: number[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const ordered = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
};
const pairCmp = (a: Pair, b: Pair) => ordered(a, b);
export const identity = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
export const coord = (i: number) => [
  i % 3,
  Math.floor(i / 3) % 3,
  Math.floor(i / 9),
];
export const distance = (a: number, b: number) =>
  coord(a).reduce((n, x, i) => n + Math.abs(x - coord(b)[i]), 0);
const marks = Array.from({ length: 18 }, (_, c) => {
  const [x, y, z] = coord(c);
  return [x + 3 * z, y + 3 * z, x + 3 * y, x + y + 5 * z];
});
export const project = (a: number[]) =>
  [0, 1, 2, 3].map((k) => unique(a.map((c) => marks[c][k])));
export const wall = (current: number[], previous?: number[]) => {
  const fresh = project(current)[3],
    prior = previous ? project(previous)[3] : [];
  return {
    fresh,
    prior,
    visible: unique([...prior, ...fresh]),
    persistent: prior.filter((x) => !fresh.includes(x)),
    both: prior.filter((x) => fresh.includes(x)),
  };
};
export function validateScore(input: unknown): Score {
  const s = input as Score;
  const arr = (a: unknown, min: number, max: number, limit: number) =>
    Array.isArray(a) &&
    a.length >= min &&
    a.length <= max &&
    a.every((x) => Number.isInteger(x) && x >= 0 && x < limit) &&
    new Set(a).size === a.length;
  if (
    !s ||
    typeof s !== "object" ||
    Array.isArray(s) ||
    Object.keys(s).some(
      (k) => !["title", "home", "blocked", "seal", "haze", "cues"].includes(k),
    )
  )
    throw Error("Invalid score fields");
  if (typeof s.title !== "string" || !s.title.trim() || s.title.length > 120)
    throw Error("Invalid title");
  if (
    !arr(s.home, 2, 4, 18) ||
    !arr(s.blocked, 0, 4, 18) ||
    s.home.some((x) => s.blocked.includes(x))
  )
    throw Error("Invalid home or blocked cells");
  if (!arr(s.seal, 1, 10, 10))
    throw Error("Invalid seal (including duplicate pixels)");
  if (
    !Array.isArray(s.haze) ||
    s.haze.length < 4 ||
    s.haze.length > 8 ||
    s.haze.some((x) => !Number.isInteger(x) || x < 0 || x > 25)
  )
    throw Error("Invalid haze");
  if (!Array.isArray(s.cues) || s.cues.length > s.haze.length)
    throw Error("Invalid cues");
  let last = 0;
  for (const c of s.cues) {
    if (
      !c ||
      Object.keys(c).some((k) => !["tick", "masks"].includes(k)) ||
      !Number.isInteger(c.tick) ||
      c.tick <= last ||
      c.tick > s.haze.length ||
      !Array.isArray(c.masks) ||
      c.masks.length !== 3 ||
      c.masks.some((m, i) => !arr(m, 0, i === 2 ? 9 : 6, i === 2 ? 9 : 6))
    )
      throw Error("Invalid cue or duplicate pixel");
    last = c.tick;
  }
  return structuredClone(s);
}
export const score = validateScore(
    data(process.env.SCORE === "tide" ? "tide" : "orbit"),
  ),
  model: Model = data("model");
export const scores = {
  orbit: validateScore(data("orbit")),
  tide: validateScore(data("tide")),
};
export function probability(
  s: { contrast: number; focus: number; haze: number },
  m: Model = model,
) {
  if (m.constant !== undefined) return m.constant;
  if (m.bins) {
    const k = [
      Math.min(4, Math.floor(s.contrast / 20)),
      Math.min(4, Math.floor(s.focus / 25)),
      Math.min(2, Math.floor(s.haze / 9)),
    ].join(":");
    return m.bins[k] ?? m.fallback ?? 0.5;
  }
  const x = [1, s.contrast / 100, s.focus / 100, s.haze / 25];
  return 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * m.w![i], 0)));
}
const getScore = (s: Position) => s.score ?? score;
const getModel = (s: Position) => s.model ?? model;
export function analyse(s: Position) {
  const sc = getScore(s),
    masks = project(s.cells),
    cue = sc.cues.find((c) => c.tick === s.tick),
    w = wall(s.cells, s.previous);
  const differences =
    cue?.masks.map((m, i) => ({
      missing: m.filter((p) => !masks[i].includes(p)),
      extra: masks[i].filter((p) => !m.includes(p)),
    })) ?? [];
  return {
    masks,
    wall: w,
    breach: sc.seal.every((p) => w.visible.includes(p)),
    differences,
    distance: differences.map((d) => d.missing.length + d.extra.length),
    match: differences.every((d) => !d.missing.length && !d.extra.length),
    next: sc.cues.find((c) => c.tick > s.tick),
    rays: [0, 1, 2, 3].map((k) =>
      Object.fromEntries(
        masks[k].map((p) => [
          p,
          s.cells
            .map((c, i) => (marks[c][k] === p ? i : -1))
            .filter((i) => i >= 0),
        ]),
      ),
    ),
    removed: s.cells.map((_, i) => project(s.cells.filter((_, j) => i !== j))),
  };
}
export function geometry(
  sc: Score,
  from: number[],
  to: number[],
): string | null {
  if (
    !Array.isArray(to) ||
    to.length !== from.length ||
    to.some(
      (c) => !Number.isInteger(c) || c < 0 || c >= 18 || sc.blocked.includes(c),
    )
  )
    return "Target outside lattice or blocked";
  if (new Set(to).size !== to.length) return "Duplicate destination";
  if (to.filter((c, i) => c !== from[i]).length > 2)
    return "More than two moving cubes";
  if (to.some((c, i) => distance(c, from[i]) > 1))
    return "Move must change one coordinate by one";
  for (let i = 0; i < from.length; i++)
    for (let j = i + 1; j < from.length; j++) {
      const a = coord(from[i]),
        b = coord(from[j]),
        c = coord(to[i]),
        d = coord(to[j]);
      let t: number | undefined,
        possible = true;
      for (let k = 0; k < 3; k++) {
        const rel = a[k] - b[k],
          v = c[k] - a[k] - d[k] + b[k];
        if (v === 0) {
          if (rel !== 0) possible = false;
        } else {
          const r = -rel / v;
          if (t !== undefined && t !== r) possible = false;
          t = r;
        }
      }
      if (possible && t !== undefined && t >= 0 && t <= 1)
        return "Simultaneous collision or exchange";
    }
  return null;
}
export const outcomes = (s: Position, t: number[]) => [
  -1,
  ...(s.fault
    ? []
    : t.map((c, i) => (c !== s.cells[i] ? i : -1)).filter((i) => i >= 0)),
];
export function preview(s: Position, target: number[], stall = -1) {
  const sc = getScore(s),
    moving = Array.isArray(target)
      ? target.map((c, i) => (c !== s.cells[i] ? i : -1)).filter((i) => i >= 0)
      : [];
  const base = { proposed: target, moving, stall };
  let reason = geometry(sc, s.cells, target);
  if (s.tick >= sc.haze.length) reason = "Closing beat already spent";
  if (!outcomes(s, Array.isArray(target) ? target : []).includes(stall))
    reason = "Stall is not permitted";
  if (reason) return { ...base, reason, frame: null };
  const cells = target.map((c, i) => (i === stall ? s.cells[i] : c));
  reason = geometry(sc, s.cells, cells);
  if (reason) return { ...base, realised: cells, reason, frame: null };
  const w = wall(cells, s.cells),
    actual = cells.filter((c, i) => c !== s.cells[i]).length;
  const energy = moving.reduce(
    (n, i) => n + (coord(target[i])[2] !== coord(s.cells[i])[2] ? 2 : 1),
    0,
  );
  const features = {
    contrast: 20 * w.fresh.length,
    focus: 100 - 20 * actual,
    haze: sc.haze[s.tick],
  };
  const p = probability(features, getModel(s)),
    loss = Math.floor(1000 * (1 - p) + 0.5);
  const frame: Position = {
    ...s,
    previous: s.cells,
    cells,
    tick: s.tick + 1,
    energy: s.energy + energy,
    loss: s.loss + loss,
    fault: s.fault || stall >= 0,
  };
  const info = analyse(frame);
  if (info.breach) reason = "Salt wall seal breach";
  else if (!info.match) reason = "Cue mismatch";
  else if (frame.tick === sc.haze.length && !eq(cells, sc.home))
    reason = "Closing labelled pose differs";
  return {
    ...base,
    realised: cells,
    reason,
    frame: reason ? null : frame,
    actualFrame: frame,
    features,
    probability: p,
    analysis: info,
  };
}
export function inspect(s: Position, target: number[], stall = -1) {
  return preview(s, target, stall).frame;
}
const neighbors = Array.from({ length: 18 }, (_, i) =>
  Array.from({ length: 18 }, (_, j) => j).filter((j) => distance(i, j) <= 1),
);
export function options(s: Position) {
  const sc = getScore(s),
    out: number[][] = [];
  if (s.tick >= sc.haze.length) return out;
  function visit(a: number[], moves: number) {
    const i = a.length;
    if (i === s.cells.length) {
      if (!geometry(sc, s.cells, a)) out.push(a);
      return;
    }
    for (const c of neighbors[s.cells[i]]) {
      const m = moves + Number(c !== s.cells[i]);
      if (m <= 2 && !sc.blocked.includes(c) && !a.includes(c))
        visit([...a, c], m);
    }
  }
  visit([], 0);
  return out.sort(ordered);
}
export function placements(sc: Score, cue: Cue) {
  const sets: number[][] = [],
    assignments: number[][] = [];
  const match = (a: number[]) =>
    project(a)
      .slice(0, 3)
      .every((m, i) => eq(m, unique(cue.masks[i])));
  function walk(a: number[]) {
    if (a.length === sc.home.length) {
      if (match(a)) {
        assignments.push(a);
        if (eq(a, unique(a))) sets.push(a);
      }
      return;
    }
    for (let c = 0; c < 18; c++)
      if (
        !sc.blocked.includes(c) &&
        !a.includes(c) &&
        marks[c].slice(0, 3).every((p, i) => cue.masks[i].includes(p))
      )
        walk([...a, c]);
  }
  walk([]);
  return {
    sets,
    assignments,
    setCount: sets.length,
    assignmentCount: assignments.length,
  };
}
type Entry = {
  value: Pair;
  target: number[];
  branches: { outcome: number; next: string; immediate: Pair; total: Pair }[];
};
export function planner(root: Position, uninterrupted = false) {
  const sc = getScore(root),
    m = getModel(root),
    start = performance.now(),
    memo = new Map<string, Entry | null>(),
    geom = new Map<string, number[][]>();
  const keys = (s: Position) =>
    s.tick + "|" + s.cells.join(",") + "|" + Number(s.fault);
  const terminal = (s: Position) =>
    s.tick === sc.haze.length &&
    eq(s.cells, sc.home) &&
    !analyse(s).breach &&
    analyse(s).match;
  // The preceding wall is checked on entrance; future legality only depends on current cells, tick and stall allowance.
  const future = new Map(
    sc.cues.map((c) => [c.tick, placements(sc, c).assignments]),
  );
  function search(s: Position): Entry | null {
    const key = keys(s);
    if (memo.has(key)) return memo.get(key)!;
    if (s.tick === sc.haze.length) {
      const e = terminal(s)
        ? { value: [0, 0] as Pair, target: [], branches: [] }
        : null;
      memo.set(key, e);
      return e;
    }
    const nextCue = sc.cues.find((c) => c.tick > s.tick),
      remaining = sc.haze.length - s.tick;
    if (
      s.cells.reduce((n, c, i) => n + distance(c, sc.home[i]), 0) >
        2 * remaining ||
      (nextCue &&
        !future
          .get(nextCue.tick)!
          .some(
            (a) =>
              a.reduce((n, c, i) => n + distance(c, s.cells[i]), 0) <=
              2 * (nextCue.tick - s.tick),
          ))
    ) {
      memo.set(key, null);
      return null;
    }
    let best: Entry | null = null;
    const gkey = s.cells.join(",");
    let opts = geom.get(gkey);
    if (!opts) {
      opts = options(s);
      geom.set(gkey, opts);
    }
    for (const target of opts) {
      const branches: Entry["branches"] = [];
      let worst: Pair = [0, 0],
        ok = true;
      for (const outcome of uninterrupted ? [-1] : outcomes(s, target)) {
        const next = inspect(s, target, outcome);
        if (!next) {
          ok = false;
          break;
        }
        const tail = search(next);
        if (!tail) {
          ok = false;
          break;
        }
        const immediate: Pair = [next.energy - s.energy, next.loss - s.loss],
          total: Pair = [
            immediate[0] + tail.value[0],
            immediate[1] + tail.value[1],
          ];
        if (pairCmp(total, worst) > 0) worst = total;
        branches.push({ outcome, next: keys(next), immediate, total });
      }
      if (ok && (!best || pairCmp(worst, best.value) < 0))
        best = { value: worst, target, branches };
    }
    memo.set(key, best);
    return best;
  }
  const initial =
    analyse(root).breach || !analyse(root).match ? null : search(root);
  function trace(worst: boolean) {
    let k = keys(root),
      e = initial;
    const out: any[] = [];
    while (e?.branches.length) {
      const b = worst
        ? e.branches.reduce((a, b) => (pairCmp(a.total, b.total) >= 0 ? a : b))
        : e.branches[0];
      out.push({ state: k, target: e.target, ...b });
      k = b.next;
      e = memo.get(k) ?? null;
    }
    return out;
  }
  const policy: Record<string, Entry> = {};
  function visit(k: string) {
    if (policy[k]) return;
    const e = memo.get(k);
    if (!e) return;
    policy[k] = e;
    e.branches.forEach((b) => visit(b.next));
  }
  if (initial) visit(keys(root));
  function admissible(t: number[]) {
    return (uninterrupted ? [-1] : outcomes(root, t)).every((o) => {
      const n = inspect(root, t, o);
      return !!n && !!search(n);
    });
  }
  const geometric = options(root),
    allowed = initial ? geometric.filter(admissible) : [];
  return {
    plan: initial
      ? {
          target: initial.target,
          cost: initial.value[0],
          value: initial.value,
          path: trace(false).map((x) => x.target),
          worst: trace(true),
          uninterrupted: trace(false),
          branches: initial.branches,
        }
      : null,
    root: keys(root),
    policy,
    states: memo.size,
    geometricCount: geometric.length,
    admissibleCount: allowed.length,
    allowed,
    elapsedMs: performance.now() - start,
    heapBytes: process.memoryUsage().heapUsed,
    scoreId: identity(sc),
    modelId: identity(m),
    values: Object.fromEntries(
      [...memo].map(([k, e]) => [k, e?.value ?? null]),
    ),
  };
}
const cache = new Map<string, ReturnType<typeof planner>>();
export function recommend(s: Position, uninterrupted = false) {
  const k = identity([
    getScore(s),
    getModel(s),
    s.cells,
    s.previous,
    s.tick,
    s.fault,
    uninterrupted,
  ]);
  const hit = cache.get(k);
  if (hit) return hit;
  const p = planner(s, uninterrupted);
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(k, p);
  return p;
}
export function caretaker() {
  const s: Position = {
    cells: [0, 2, 16],
    tick: 0,
    energy: 0,
    loss: 0,
    fault: false,
    score: {
      title: "Caretaker",
      home: [0, 2, 16],
      blocked: [],
      seal: [0, 1, 2],
      haze: [0, 0, 0, 0],
      cues: [],
    },
  };
  return {
    opening: analyse(s),
    execution: preview(s, [3, 2, 16], -1),
    stall: preview(s, [3, 2, 16], 0),
  };
}
export function greedy(s: Position) {
  const sc = getScore(s),
    cue = sc.cues.find((c) => c.tick > s.tick),
    dest = cue ? placements(sc, cue).assignments : [sc.home];
  let best: number[] | null = null,
    v = Infinity;
  for (const t of options(s)) {
    const n = Math.min(
      ...dest.map((a) => a.reduce((sum, c, i) => sum + distance(c, t[i]), 0)),
    );
    if (n < v) {
      best = t;
      v = n;
    }
  }
  return { target: best, distance: Number.isFinite(v) ? v : null };
}
