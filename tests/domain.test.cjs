const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  score,
  scores,
  model,
  validateScore,
  coord,
  project,
  wall,
  geometry,
  preview,
  inspect,
  planner,
  placements,
  caretaker,
  probability,
} = require("../dist/stage");
const { opening, decide } = require("../dist/show"),
  { verify, solver } = require("../scripts/verify.cjs");
const root = (sc) => opening(sc),
  clone = structuredClone;
const open = { action: "open", key: "open", version: 0 };
const cases = [
  ["coordinate 8", () => assert.deepEqual(coord(8), [2, 2, 0])],
  ["coordinate 9", () => assert.deepEqual(coord(9), [0, 0, 1])],
  ["roof ray overlap", () => assert.deepEqual(project([0, 9])[2], [0])],
  ["east ray overlap", () => assert.deepEqual(project([0, 3])[0], [0])],
  ["west unique", () => assert.deepEqual(project([0, 3])[1], [0, 1])],
  [
    "salt projection",
    () => assert.deepEqual(project([0, 2, 16])[3], [0, 2, 8]),
  ],
  [
    "wall memory",
    () => assert.deepEqual(wall([3, 2, 16], [0, 2, 16]).visible, [0, 1, 2, 8]),
  ],
  [
    "wall persistence",
    () => assert.deepEqual(wall([3, 2, 16], [0, 2, 16]).persistent, [0]),
  ],
  [
    "wall both",
    () => assert.deepEqual(wall([3, 2, 16], [0, 2, 16]).both, [2, 8]),
  ],
  ["invalid wrap", () => assert.ok(geometry(score, [2, 5, 16], [3, 5, 16]))],
  ["invalid blocked", () => assert.ok(geometry(score, [3, 5, 16], [4, 5, 16]))],
  [
    "duplicate destination",
    () => assert.ok(geometry(score, [0, 2, 16], [1, 1, 16])),
  ],
  ["exchange", () => assert.ok(geometry(score, [0, 1, 16], [1, 0, 16]))],
  [
    "vacated destination",
    () =>
      assert.equal(
        geometry({ ...score, blocked: [] }, [0, 1, 16], [1, 2, 16]),
        null,
      ),
  ],
  [
    "too many moves",
    () =>
      assert.ok(geometry({ ...score, blocked: [] }, [0, 2, 16], [3, 5, 13])),
  ],
  ["out of bounds", () => assert.ok(geometry(score, [0, 2, 16], [-1, 2, 16]))],
  [
    "stall available",
    () => assert.equal(inspect(root(score), [3, 5, 16], 0).fault, true),
  ],
  [
    "stall uses motor energy",
    () => assert.equal(inspect(root(score), [3, 5, 16], 0).energy, 2),
  ],
  [
    "stationary cannot stall",
    () => assert.equal(inspect(root(score), score.home, 0), null),
  ],
  [
    "stall remains used",
    () => {
      let s = inspect(root(score), [3, 5, 16], 0);
      assert.equal(inspect(s, [3, 5, 16], -1).fault, true);
    },
  ],
  [
    "second stall denied",
    () => {
      let s = inspect(root(score), [3, 5, 16], 0);
      assert.equal(inspect(s, [3, 5, 16], 0), null);
    },
  ],
  [
    "opening cue validates",
    () => assert.deepEqual(validateScore(score), score),
  ],
  [
    "duplicate home rejected",
    () => assert.throws(() => validateScore({ ...score, home: [0, 0, 16] })),
  ],
  [
    "duplicate pixels rejected",
    () => {
      const s = clone(score);
      s.cues[0].masks[0] = [0, 0];
      assert.throws(() => validateScore(s));
    },
  ],
  [
    "unattainable cue remains well formed",
    () => {
      const s = clone(score);
      s.cues[0].masks[0] = [];
      assert.doesNotThrow(() => validateScore(s));
    },
  ],
  [
    "haze invalid",
    () => assert.throws(() => validateScore({ ...score, haze: [0, 0, 0, 26] })),
  ],
  [
    "opening seal cannot certify",
    () => assert.equal(planner(root({ ...score, seal: [0] })).plan, null),
  ],
  [
    "caretaker seal under execution",
    () => assert.equal(caretaker().execution.analysis.breach, true),
  ],
  [
    "caretaker no breach under stall",
    () => assert.equal(caretaker().stall.analysis.breach, false),
  ],
  [
    "probability agreement",
    () =>
      assert.ok(
        Math.abs(
          probability({ contrast: 60, focus: 80, haze: 10 }) -
            require("../scripts/verify.cjs").probability(model, 60, 80, 10),
        ) < 1e-12,
      ),
  ],
  [
    "label permutations",
    () => {
      const p = placements(score, score.cues[0]);
      assert.equal(p.assignmentCount, 6 * p.setCount);
    },
  ],
  [
    "role denied",
    () => assert.throws(() => decide(root(score), open, "operator")),
  ],
  [
    "open version increments",
    () => assert.equal(decide(root(score), open, "director").version, 1),
  ],
  [
    "stale version",
    () =>
      assert.throws(() =>
        decide(root(score), { ...open, version: 1 }, "director"),
      ),
  ],
  [
    "unknown payload",
    () =>
      assert.throws(() =>
        decide(root(score), { ...open, stall: -1 }, "director"),
      ),
  ],
  [
    "queue no beat charge",
    () => {
      const s = decide(root(score), open, "director"),
        q = decide(
          s,
          { action: "queue", key: "q", version: 1, target: [3, 5, 16] },
          "director",
        );
      assert.equal(q.tick, 0);
      assert.equal(q.energy, 0);
      assert.equal(q.phase, "Pending");
    },
  ],
  [
    "queue stationary loses guarantee",
    () => {
      const s = decide(root(score), open, "director");
      assert.throws(() =>
        decide(
          s,
          { action: "queue", key: "q", version: 1, target: score.home },
          "director",
        ),
      );
    },
  ],
  [
    "record advances once",
    () => {
      const s = decide(root(score), open, "director"),
        q = decide(
          s,
          { action: "queue", key: "q", version: 1, target: [3, 5, 16] },
          "director",
        );
      const r = decide(
        q,
        { action: "record", key: "r", version: 2, stall: 0 },
        "operator",
      );
      assert.equal(r.tick, 1);
      assert.equal(r.version, 3);
      assert.equal(r.energy, 2);
    },
  ],
  [
    "both assessed certificates independent",
    () => {
      for (const sc of Object.values(scores)) {
        const p = planner(root(sc));
        assert.deepEqual(verify(sc, model, p).value, p.plan.value);
      }
    },
  ],
  [
    "altered certificate rejected",
    () => {
      const p = planner(root(score));
      p.policy[p.root].branches.pop();
      assert.throws(() => verify(score, model, p), /outcome/);
    },
  ],
  [
    "random small exact instances",
    () => {
      let seed = 241835;
      for (let i = 0; i < 4; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const a = seed % 9,
          b = 9 + ((seed >>> 8) % 9);
        const sc = {
          title: "seed " + seed,
          home: [a, b],
          blocked: [],
          seal: [9],
          haze: [3, 6, 9, 12],
          cues: [],
        };
        const p = planner(root(sc)),
          q = solver(sc, model).opening();
        assert.deepEqual(p.plan?.value ?? null, q?.value ?? null);
      }
    },
  ],
];
for (const [name, fn] of cases) test(name, fn);
