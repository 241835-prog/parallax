import {
  Score,
  Position,
  model,
  project,
  planner,
  options,
  outcomes,
  preview,
  geometry,
} from "./stage";
type Edit = [number, number, number];
const cmp = (a: Edit[], b: Edit[]) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++)
    for (let j = 0; j < 3; j++)
      if (a[i][j] !== b[i][j]) return a[i][j] - b[i][j];
  return a.length - b.length;
};
export function concession(sc: Score) {
  const root = (score: Score): Position => ({
    cells: score.home,
    tick: 0,
    fault: false,
    energy: 0,
    loss: 0,
    score,
    model,
  });
  const original = planner(root(sc));
  if (original.plan)
    return { score: sc, edits: [], value: original.plan.value, checked: 1 };
  const masks = new Map<string, number[][]>();
  function walk(a: number[], start: number) {
    if (a.length === sc.home.length) {
      const m = project(a).slice(0, 3);
      masks.set(JSON.stringify(m), m);
      return;
    }
    for (let c = start; c < 18; c++)
      if (!sc.blocked.includes(c)) walk([...a, c], c + 1);
  }
  walk([], 0);
  const first = new Set<string>();
  // Beat-one cues must have a common projection for all possible outcomes.
  for (const t of options(root(sc))) {
    const images = outcomes(root(sc), t).map((o) => {
      const a = t.map((c, i) => (i === o ? sc.home[i] : c));
      return geometry(sc, sc.home, a)
        ? null
        : JSON.stringify(project(a).slice(0, 3));
    });
    if (images[0] && images.every((x) => x === images[0])) first.add(images[0]);
  }
  const lists = sc.cues.map((c) =>
    [...masks.entries()]
      .filter(
        ([k]) =>
          (c.tick !== 1 || first.has(k)) &&
          (c.tick !== sc.haze.length ||
            k === JSON.stringify(project(sc.home).slice(0, 3))),
      )
      .map(([, m]) => {
        const edits: Edit[] = [];
        m.forEach((p, i) => {
          for (let x = 0; x < (i === 2 ? 9 : 6); x++)
            if (p.includes(x) !== c.masks[i].includes(x))
              edits.push([c.tick, i, x]);
        });
        return { m, edits };
      })
      .sort((a, b) => a.edits.length - b.edits.length || cmp(a.edits, b.edits)),
  );
  let checked = 1;
  const lower = lists.map((l) => l[0]?.edits.length ?? Infinity);
  if (lower.some((x) => !Number.isFinite(x)))
    return {
      score: null,
      edits: null,
      checked,
      reason: "No possible cue mask",
    };
  const min = lower.reduce((a, b) => a + b, 0),
    max = sc.cues.length * 21;
  for (let budget = min; budget <= max; budget++) {
    let best: {
      score: Score;
      edits: Edit[];
      value: [number, number];
      checked: number;
    } | null = null;
    function dfs(i: number, cues: Score["cues"], edits: Edit[]) {
      if (edits.length + lower.slice(i).reduce((a, b) => a + b, 0) > budget)
        return;
      if (i === lists.length) {
        if (edits.length !== budget || (best && cmp(edits, best.edits) >= 0))
          return;
        const revised = { ...sc, cues };
        checked++;
        const p = planner(root(revised));
        if (p.plan)
          best = { score: revised, edits, value: p.plan.value, checked };
        return;
      }
      for (const choice of lists[i]) {
        if (
          edits.length +
            choice.edits.length +
            lower.slice(i + 1).reduce((a, b) => a + b, 0) >
          budget
        )
          break;
        dfs(
          i + 1,
          [...cues, { tick: sc.cues[i].tick, masks: choice.m }],
          [...edits, ...choice.edits],
        );
      }
    }
    dfs(0, [], []);
    if (best) return { ...(best as object), checked };
  }
  return {
    score: null,
    edits: null,
    checked,
    reason: "No permitted edit set admits a performance",
  };
}
