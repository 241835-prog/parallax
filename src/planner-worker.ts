import { parentPort, workerData } from "node:worker_threads";
import {
  planner,
  placements,
  greedy,
  caretaker,
  scores,
  model,
  validateScore,
  Position,
} from "./stage";
import { concession } from "./revision";
try {
  const { kind, state, input } = workerData;
  let result: unknown;
  if (kind === "revision") result = concession(validateScore(input));
  else if (kind === "score") {
    const sc = validateScore(input);
    const root: Position = {
      score: sc,
      model,
      cells: sc.home,
      tick: 0,
      fault: false,
      energy: 0,
      loss: 0,
    };
    result = {
      ...planner(root),
      placements: sc.cues.map((c) => ({ tick: c.tick, ...placements(sc, c) })),
      uninterrupted: planner(root, true).plan,
    };
  } else result = { ...planner(state), greedy: greedy(state) };
  parentPort!.postMessage({ result });
} catch (e) {
  parentPort!.postMessage({ error: (e as Error).message });
}
