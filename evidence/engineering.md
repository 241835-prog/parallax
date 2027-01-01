# Engineering and AI-assisted work record

Definition of done: acceptance condition met, tests and review pass, immutable image identified, deployed application-level result recorded. Local tests are not external release evidence.

| Story | Acceptance | Owner | Dependency | Review state |
|---|---|---|---|---|
| Director receives guaranteed instruction | Every outcome feasible; lexicographic minimax | Student 241835 (review/defence) | Geometry and model | Independent verifier checked |
| Operator records exactly once | Stable key, version, transaction, no duplicate charge | Student 241835 | Journal, auth | Review integration evidence |
| Critic reconstructs publication | Pinned versions, replay, certificates | Student 241835 | Planner, journal | Review evidence |
| Panel reproduces release | Image digest, tests, deployment approval, restored instance | Student 241835 | All stories | GitHub/lab action required |

Create GitHub Project issues from these; move through To do, In progress, In review and Done only after actual checks; link actual PR/Actions run.

Engineering decisions:
1. Labelled DP, not sorted occupied sets: labels return home and stall allowance affects continuation. Key = beat, ordered pose, used-stall flag; incoming wall already checked. Reconsider if persistence extends to more frames.
2. Brier selection by intact sessions 76–90; fitting 1–75, refitting 1–90, evaluating 91–140. Compare constant, logistic, histogram. Model changes loss tie-breaks, not minimum energy. Reconsider after drift.
3. PostgreSQL advisory per-show lock before row lock. Handles opening missing row. Version and full command compare protect concurrent operations; cost serializes a show. Reconsider if measured lock waits dominate.
4. Immutable Redis show/version key, authoritative latest version read from PostgreSQL. Avoids stale cache after committed write; measure database overhead before changing.
5. Worker thread for private plans; bounded request time. Open/queue still compute synchronously under transaction; challenging four-cube scores may be slower, consider precomputed policy with transactional version recheck.

AI read exam and starter, corrected geometry, planner, scores/model, REST persistence/UI, created verifier/tests and ops. Verify with code, independent calculations and actual tests; student must review, explain and adapt a change. No fake user contribution, approval, PR, registry digest or benchmark claimed.
