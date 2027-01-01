import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import {
  HashRouter,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import "./style.css";
const slice = createSlice({
  name: "studio",
  initialState: { show: null, events: [], catalog: null },
  reducers: { load: (s, a) => ({ ...s, ...a.payload }) },
});
const store = configureStore({ reducer: slice.reducer });
const labels = ["A", "B", "C", "D"],
  names = ["East", "West", "Roof", "Salt wall"];
const marks = (c) => {
  const x = c % 3,
    y = Math.floor(c / 3) % 3,
    z = Math.floor(c / 9);
  return [x + 3 * z, y + 3 * z, x + 3 * y, x + y + 5 * z];
};
const csv = (a) => a.join(" · "),
  json = (v) => JSON.stringify(v, null, 2);
function download(name, v) {
  const u = URL.createObjectURL(
    new Blob([json(v)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function Grid({
  title,
  sub,
  width = 3,
  height = 2,
  pixels = [],
  ghost = [],
  offset = 0,
  cells = [],
  onSelect,
  selected = [],
  persistent = [],
  both = [],
}) {
  return (
    <article className="panel screen">
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          <span className="muted">{sub}</span>
        </div>
        <span className="tiny">
          {width} × {height}
        </span>
      </div>
      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(" + width + ",1fr)" }}
      >
        {Array.from({ length: width * height }, (_, i) => {
          const p = i + offset,
            hit = pixels.includes(p),
            label = cells.indexOf(p);
          return (
            <button
              type="button"
              className={
                "pixel " +
                (hit ? "dark " : "") +
                (ghost.includes(p) ? "outline " : "") +
                (persistent.includes(p) ? "persist " : "") +
                (both.includes(p) ? "both " : "") +
                (selected.includes(p) ? "selected " : "")
              }
              key={p}
              onClick={() => onSelect?.(p)}
              aria-label={title + " pixel " + p + (hit ? " dark" : " light")}
            >
              {label >= 0 ? <strong>{labels[label]}</strong> : p}
            </button>
          );
        })}
      </div>
    </article>
  );
}
function Frame({ s, score, selected, setSelected, setRay }) {
  const [ray, R] = useState(null);
  const visible = s.wall?.visible ?? s.masks[3];
  const pick = (k, p) => {
    const ids = s.cells
      .map((c, i) => (marks(c)[k] === p ? i : -1))
      .filter((i) => i >= 0);
    const prev = (s.previous ?? [])
      .map((c, i) => (marks(c)[k] === p ? i : -1))
      .filter((i) => i >= 0);
    R({ k, p, ids, prev });
    setRay?.({ k, p, ids, prev });
  };
  return (
    <>
      <div className="section-title">
        <h2>Stage geometry</h2>
        <span>Click any cube to trace its projections</span>
      </div>
      <div className="stage-grid">
        {[0, 1].map((z) => (
          <Grid
            key={z}
            title={"Level " + z}
            sub={z ? "Upper lattice" : "Lower lattice"}
            height={3}
            offset={9 * z}
            pixels={s.cells}
            cells={s.cells}
            ghost={score.blocked}
            selected={selected === null ? [] : [s.cells[selected]]}
            onSelect={(p) =>
              setSelected(s.cells.includes(p) ? s.cells.indexOf(p) : null)
            }
          />
        ))}
        <article className="panel cube-panel">
          <h3>Labelled positions</h3>
          {s.cells.map((c, i) => (
            <button
              className={"cube-row " + (selected === i ? "active" : "")}
              key={i}
              onClick={() => setSelected(i)}
            >
              <b className="cube">{labels[i]}</b>
              <span>
                Cell {c}
                <small>
                  ({c % 3}, {Math.floor(c / 3) % 3}, {Math.floor(c / 9)})
                </small>
              </span>
            </button>
          ))}
          {selected !== null && (
            <small>
              Removing {labels[selected]} leaves{" "}
              {names
                .map((n, i) => n + ": " + csv(s.removed?.[selected]?.[i] ?? []))
                .join(" | ")}
            </small>
          )}
          <div className="legend">
            <span>
              <i className="swatch dark" />
              Cube
            </span>
            <span>
              <i className="swatch outline" />
              Blocked
            </span>
          </div>
        </article>
      </div>
      <div className="section-title">
        <h2>Audience projections</h2>
        <span>Dark pixels = occupied rays</span>
      </div>
      <div className="screens">
        {s.masks.map((m, i) => (
          <Grid
            key={i}
            title={names[i]}
            sub={
              i === 3
                ? "Current ∪ preceding beat"
                : i === 2
                  ? "x + 3y"
                  : i === 1
                    ? "y + 3z"
                    : "x + 3z"
            }
            width={i === 3 ? 5 : 3}
            height={i === 2 ? 3 : 2}
            pixels={i === 3 ? visible : m}
            ghost={i === 3 ? score.seal : (s.next?.masks[i] ?? [])}
            persistent={i === 3 ? s.wall?.persistent : []}
            both={i === 3 ? s.wall?.both : []}
            selected={selected === null ? [] : [marks(s.cells[selected])[i]]}
            onSelect={(p) => pick(i, p)}
          />
        ))}
      </div>
      <div className="callout">
        <b>{s.breach ? "Seal breach" : "Seal clear"}</b>
        <span>
          Fresh {csv(s.wall?.fresh ?? []) || "—"} · Persisting{" "}
          {csv(s.wall?.persistent ?? []) || "—"} · Both{" "}
          {csv(s.wall?.both ?? []) || "—"}
        </span>
        {ray && (
          <span>
            {names[ray.k]} pixel {ray.p}: current{" "}
            {ray.ids.map((i) => labels[i]).join(", ") || "none"}; previous{" "}
            {ray.prev.map((i) => labels[i]).join(", ") || "none"}
          </span>
        )}
      </div>
    </>
  );
}
function Studio() {
  const dispatch = useDispatch(),
    { show: s, events, catalog } = useSelector((x) => x);
  const location = useLocation(),
    navigate = useNavigate(),
    params = new URLSearchParams(location.search),
    id = params.get("show") || "night",
    at = params.get("at") ?? "";
  const [role, R] = useState(sessionStorage.getItem("role") || "director"),
    [pass, P] = useState(""),
    [showName, I] = useState(id),
    [token, T] = useState(sessionStorage.getItem("token") || ""),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [status, S] = useState("Ready"),
    [target, D] = useState(""),
    [stall, St] = useState(-1),
    [preview, V] = useState(null),
    [plan, F] = useState(null),
    [selected, Sel] = useState(null),
    [draft, Dr] = useState(""),
    [analysis, An] = useState(null),
    [proposal, Pr] = useState(null),
    [experiment, Ex] = useState(null),
    [lighting, Li] = useState(null),
    [playing, Play] = useState(false),
    [branch, Br] = useState(""),
    [requestKey, K] = useState(null);
  const route =
      location.pathname === "/" ? "stage" : location.pathname.slice(1),
    path = "api/show/" + id,
    query = at === "" ? "" : "?at=" + at;
  const sessionRef = useRef(token);
  sessionRef.current = token;
  const seq = useRef(0);
  const link = (page, show = id, version = at) =>
    "/" +
    page +
    "?show=" +
    encodeURIComponent(show) +
    (version !== "" ? "&at=" + version : "");
  function setAt(v) {
    navigate(link(route, id, v));
    V(null);
    F(null);
    Br("");
  }
  function signout() {
    sessionStorage.removeItem("token");
    T("");
    S("Signed out");
    dispatch(slice.actions.load({ show: null, events: [] }));
  }
  async function api(url, body, authToken = token) {
    let res;
    try {
      res = await fetch("/" + url, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + authToken,
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      });
    } catch (e) {
      S("Offline · retrying");
      throw Error("Connection unavailable. Your pinned view is preserved.");
    }
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401 && authToken) {
        signout();
        S("Session expired");
      }
      throw Error(
        Array.isArray(data.message)
          ? data.message.join("; ")
          : data.message || res.status,
      );
    }
    return data;
  }
  async function run(fn) {
    B(true);
    E("");
    S("Working…");
    try {
      await fn();
      S("Connected");
    } catch (e) {
      E(e.message);
      S("Refused / unavailable");
    } finally {
      B(false);
    }
  }
  async function refresh() {
    const n = ++seq.current;
    const [show, events, catalog] = await Promise.all([
      api(path + query),
      api(path + "/events"),
      api("api/score"),
    ]);
    if (n !== seq.current || !sessionRef.current) return;
    dispatch(slice.actions.load({ show, events, catalog }));
    S("Connected");
  }
  useEffect(() => {
    if (!token) return;
    run(refresh);
    const timer = setInterval(() => refresh().catch((e) => E(e.message)), 4000);
    return () => {
      clearInterval(timer);
      seq.current++;
    };
  }, [token, id, at]);
  useEffect(() => {
    if (s && !draft) Dr(json(s.score ?? catalog));
  }, [s]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const n = at === "" ? 0 : Number(at) + 1;
      if (n > events.length) {
        Play(false);
        return;
      }
      setAt(String(n));
    }, 1100);
    return () => clearInterval(t);
  }, [playing, at, events.length]);
  const move = () =>
    target.trim() ? target.trim().split(/[ ,]+/).map(Number) : s.cells;
  async function commit(action, extra = {}) {
    await run(async () => {
      const meaning = json({ action, version: s.version, ...extra });
      const key =
        requestKey?.meaning === meaning ? requestKey.key : crypto.randomUUID();
      K({ meaning, key });
      await api(path, { action, key, version: s.version, ...extra });
      K(null);
      V(null);
      F(null);
      await refresh();
    });
  }
  const calculate = () =>
    run(async () => {
      const p = await api(path + "/plan" + query);
      F(p);
      Br(p.root);
      if (p.plan?.target.length) D(p.plan.target.join(", "));
    });
  const parseDraft = () => JSON.parse(draft);
  if (!token)
    return (
      <div className="auth">
        <div className="auth-art">
          <div className="art-logo">
            PARALLAX<span> / STUDIO</span>
          </div>
          <div className="art-grid">
            {Array.from({ length: 36 }, (_, i) => (
              <div
                key={i}
                className={[2, 7, 8, 13, 14, 20, 25].includes(i) ? "lit" : ""}
              />
            ))}
          </div>
          <div>
            <p className="overline">FESTIVAL OF THREE HORIZONS</p>
            <h1>
              One stage.
              <br />
              Four shadows.
            </h1>
            <p className="art-copy">
              A rehearsal and performance system for the tower.
            </p>
          </div>
        </div>
        <main className="auth-form">
          <span className="eyebrow">STUDIO ACCESS</span>
          <h1>Welcome back</h1>
          <p className="muted">Choose your desk to enter a production.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const result = await api(
                  "login",
                  { name: role, password: pass },
                  "",
                );
                sessionStorage.setItem("token", result.token);
                sessionStorage.setItem("role", role);
                T(result.token);
                P("");
                navigate(link("stage", showName, ""));
              });
            }}
          >
            <label>
              Desk
              <select value={role} onChange={(e) => R(e.target.value)}>
                {["director", "operator", "critic"].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Access phrase
              <input
                type="password"
                required
                value={pass}
                onChange={(e) => P(e.target.value)}
              />
            </label>
            <label>
              Show identifier
              <input
                required
                pattern="[a-z0-9\-]{1,40}"
                value={showName}
                onChange={(e) => I(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              Enter studio
            </button>
          </form>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <small>{status}</small>
        </main>
      </div>
    );
  if (!s)
    return (
      <main className="loading">
        <h1>Connecting to stage…</h1>
        <p>{error}</p>
        <button onClick={signout}>Sign out</button>
      </main>
    );
  const sc = s.score ?? catalog,
    shown = preview?.actualFrame
      ? { ...preview.actualFrame, ...preview.analysis }
      : null,
    entry = plan?.policy[branch];
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <i />
          PARALLAX<span>Shadow studio</span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        {[
          ["stage", "Stage", "◫"],
          ["score", "Score editor", "▤"],
          ["policy", "Policy", "⌘"],
          ["journal", "Journal", "≡"],
          ["lighting", "Lighting lab", "◉"],
        ].map(([p, n, icon]) => (
          <NavLink key={p} className={route === p ? "active" : ""} to={link(p)}>
            <span>{icon}</span>
            {n}
          </NavLink>
        ))}
        <div className="aside-bottom">
          <span className="nav-label">SIGNED IN AS</span>
          <strong className="capitalize">{role}</strong>
          <button onClick={signout}>Sign out</button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <div className="crumb">
            Productions <span>/</span> {id}
          </div>
          <div className="header-controls">
            <span
              className={
                "connection " + (status === "Connected" ? "online" : "")
              }
            >
              {status}
            </span>
            <input
              aria-label="Show identifier"
              value={showName}
              onChange={(e) => I(e.target.value)}
              pattern="[a-z0-9\-]{1,40}"
            />
            <button
              onClick={() => {
                if (/^[a-z0-9-]{1,40}$/.test(showName)) {
                  Dr("");
                  An(null);
                  Pr(null);
                  F(null);
                  V(null);
                  navigate(link(route, showName, ""));
                }
              }}
            >
              Switch
            </button>
          </div>
        </header>
        <main>
          <div className="heading">
            <div>
              <div className="eyebrow">
                {route === "stage"
                  ? "PERFORMANCE CONSOLE"
                  : route === "score"
                    ? "SCRIPT WORKSHOP"
                    : route === "policy"
                      ? "GUARANTEE ANALYSIS"
                      : route === "journal"
                        ? "DECISION RECORD"
                        : "VISIBILITY MODELLING"}
              </div>
              <h1>{sc.title}</h1>
              <p className="muted">
                Show {id} · {role} desk · {s.model.version}
              </p>
            </div>
            <div className="phase">
              <span className="dot" />
              {s.phase}
              <small>
                {at === "" ? "LIVE" : "HISTORICAL"} · v{s.version}
              </small>
            </div>
          </div>
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="stats">
            {[
              ["Beat", s.tick + " / " + sc.haze.length],
              ["Energy", s.energy],
              ["Visibility loss", s.loss],
              ["Stall allowance", s.fault ? "Used" : "Available"],
            ].map(([n, v]) => (
              <div key={n}>
                <span>{n}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="timeline">
            <div>
              <b>Playback</b>
              <span className="muted">Version {s.version}</span>
            </div>
            {Array.from({ length: sc.haze.length + 1 }, (_, t) => (
              <button
                key={t}
                className={t === s.tick ? "current" : t < s.tick ? "done" : ""}
                onClick={() => {
                  const e = events.find(
                    (e) =>
                      e.snapshot.tick === t && e.snapshot.phase !== "Pending",
                  );
                  setAt(t === 0 ? "0" : e ? String(e.version) : at);
                }}
              >
                {t}
                {sc.cues.some((c) => c.tick === t) && <small>cue</small>}
              </button>
            ))}
            <button onClick={() => setAt(String(Math.max(0, s.version - 1)))}>
              ‹
            </button>
            <button
              onClick={() =>
                setAt(String(Math.min(events.length, s.version + 1)))
              }
            >
              ›
            </button>
            <button onClick={() => Play(!playing)}>
              {playing ? "Pause" : "Replay"}
            </button>
            <button
              onClick={() => {
                Play(false);
                setAt("");
              }}
            >
              Live
            </button>
          </div>
          {route === "stage" && (
            <>
              <Frame s={s} score={sc} selected={selected} setSelected={Sel} />
              <section className="panel controls">
                <h2>Control desk</h2>
                <p className="muted">
                  {at !== ""
                    ? "Pinned historical view — live actions disabled."
                    : "Queue and record are separate decisions. Preview never changes the journal."}
                </p>
                <fieldset disabled={busy || at !== ""}>
                  {role === "director" && s.phase === "Dark" && (
                    <button className="primary" onClick={() => commit("open")}>
                      Open certified show
                    </button>
                  )}
                  {s.phase === "Live" && s.tick < sc.haze.length && (
                    <div className="control-row">
                      <label>
                        Target cells (A onward)
                        <input
                          value={target}
                          placeholder={s.cells.join(", ")}
                          onChange={(e) => D(e.target.value)}
                        />
                      </label>
                      <button onClick={calculate}>Recommend</button>
                      {role === "director" && (
                        <button
                          className="primary"
                          onClick={() => commit("queue", { target: move() })}
                        >
                          Queue instruction
                        </button>
                      )}
                    </div>
                  )}
                  {s.phase === "Pending" && (
                    <div className="pending">
                      <b>Pending target: {csv(s.pending)}</b>
                      <span>From {csv(s.cells)}</span>
                      {role === "operator" ? (
                        [
                          -1,
                          ...s.pending
                            .map((p, i) => i)
                            .filter(
                              (i) => s.pending[i] !== s.cells[i] && !s.fault,
                            ),
                        ].map((i) => (
                          <button
                            className="primary"
                            key={i}
                            onClick={() => commit("record", { stall: i })}
                          >
                            {i === -1 ? "Full execution" : "Stall " + labels[i]}
                          </button>
                        ))
                      ) : (
                        <p>Awaiting operator receipt</p>
                      )}
                    </div>
                  )}
                  {role === "director" &&
                    s.phase === "Live" &&
                    s.tick === sc.haze.length && (
                      <button
                        className="primary"
                        onClick={() => commit("submit")}
                      >
                        Submit for review
                      </button>
                    )}
                  {role === "critic" && s.phase === "Review" && (
                    <button
                      className="primary"
                      onClick={() => commit("publish")}
                    >
                      Publish verified show
                    </button>
                  )}
                </fieldset>
                <div className="control-row">
                  <label>
                    Private outcome
                    <select value={stall} onChange={(e) => St(+e.target.value)}>
                      <option value={-1}>Full execution</option>
                      {labels.slice(0, s.cells.length).map((l, i) => (
                        <option key={i} value={i}>
                          Stall {l}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () =>
                        V(
                          await api(path + "/check" + query, {
                            target: move(),
                            stall,
                          }),
                        ),
                      )
                    }
                  >
                    Preview privately
                  </button>
                </div>
                {plan && (
                  <p>
                    {plan.plan
                      ? "Preferred pair " +
                        csv(plan.plan.value) +
                        " · target " +
                        csv(plan.plan.target)
                      : "No guaranteed route"}{" "}
                    · {plan.geometricCount} geometric / {plan.admissibleCount}{" "}
                    admissible
                  </p>
                )}
              </section>
              {preview && (
                <section className="preview">
                  <h2>PRIVATE PREVIEW — not live</h2>
                  <p>
                    {preview.reason || "Legal realised frame"} · Proposed{" "}
                    {csv(preview.proposed)} · Realised{" "}
                    {csv(preview.realised ?? [])}
                  </p>
                  {shown && (
                    <Frame
                      s={shown}
                      score={sc}
                      selected={selected}
                      setSelected={Sel}
                    />
                  )}
                </section>
              )}
            </>
          )}
          {route === "score" && (
            <section className="panel editor">
              <h2>Score revision</h2>
              <div className="control-row">
                <button
                  onClick={() => {
                    Dr(json(catalog.scores.orbit));
                    An(null);
                    Pr(null);
                  }}
                >
                  Load The Twins
                </button>
                <button
                  onClick={() => {
                    Dr(json(catalog.scores.tide));
                    An(null);
                    Pr(null);
                  }}
                >
                  Load The Ferryman
                </button>
                <button
                  onClick={() => {
                    const c = structuredClone(catalog.scores.orbit);
                    c.cues[0].tick = 1;
                    Dr(json(c));
                    An(null);
                    Pr(null);
                  }}
                >
                  Matinee dispute
                </button>
              </div>
              <textarea
                spellCheck="false"
                value={draft}
                onChange={(e) => {
                  Dr(e.target.value);
                  An(null);
                  Pr(null);
                }}
                rows={18}
              />
              <div className="control-row">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      An(
                        await api("api/score/analyse", { score: parseDraft() }),
                      ),
                    )
                  }
                >
                  Validate & analyse
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      Pr(
                        await api("api/score/concession", {
                          score: parseDraft(),
                        }),
                      ),
                    )
                  }
                >
                  Find minimum edits
                </button>
              </div>
              {analysis && (
                <div className="callout">
                  <b>
                    {analysis.plan
                      ? "Guaranteed: " + csv(analysis.plan.value)
                      : "Impossible under interruption"}
                  </b>
                  <span>
                    Uninterrupted:{" "}
                    {analysis.uninterrupted
                      ? csv(analysis.uninterrupted.value)
                      : "impossible"}
                  </span>
                  {analysis.placements.map((c) => (
                    <span key={c.tick}>
                      Cue {c.tick}: {c.setCount} occupied sets /{" "}
                      {c.assignmentCount} labelled assignments
                    </span>
                  ))}
                </div>
              )}
              {proposal && (
                <div className="proposal">
                  <h3>Proposed edits</h3>
                  <p>
                    {proposal.edits
                      ?.map(
                        ([t, i, p]) =>
                          "Beat " + t + " · " + names[i] + " pixel " + p,
                      )
                      .join(" | ") ||
                      proposal.reason ||
                      "No edits required"}
                  </p>
                  <pre>{json(proposal.score)}</pre>
                  {proposal.score && (
                    <button onClick={() => Dr(json(proposal.score))}>
                      Use proposal in draft
                    </button>
                  )}
                </div>
              )}
              {role === "director" && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const child =
                        id.slice(0, 25) + "-rev-" + Date.now().toString(36);
                      await api("api/show/" + child, {
                        key: crypto.randomUUID(),
                        version: 0,
                        action: "open",
                        score: parseDraft(),
                        parent: id,
                      });
                      I(child);
                      navigate(link("stage", child, ""));
                    })
                  }
                >
                  Open as separate revision
                </button>
              )}
            </section>
          )}
          {route === "policy" && (
            <section className="panel">
              <h2>Exact adaptive policy</h2>
              <button className="primary" onClick={calculate} disabled={busy}>
                Calculate at selected version
              </button>
              {plan && (
                <>
                  <p>
                    {plan.plan
                      ? "Guaranteed pair " + csv(plan.plan.value)
                      : "No guaranteed continuation"}
                  </p>
                  <p>
                    {plan.states} explored · {Math.round(plan.elapsedMs)} ms ·{" "}
                    {Math.round(plan.heapBytes / 1048576)} MiB heap ·{" "}
                    {plan.geometricCount} geometric / {plan.admissibleCount}{" "}
                    admissible
                  </p>
                  <p>
                    Greedy target {csv(plan.greedy?.target ?? [])} · Manhattan{" "}
                    {plan.greedy?.distance ?? "—"}
                  </p>
                  {entry && (
                    <div className="branch">
                      <b>State {branch}</b>
                      <p>
                        Target {csv(entry.target)} · value {csv(entry.value)}
                      </p>
                      {entry.branches.map((b) => (
                        <button key={b.outcome} onClick={() => Br(b.next)}>
                          {b.outcome === -1
                            ? "Full execution"
                            : "Stall " + labels[b.outcome]}{" "}
                          → {csv(b.total)}
                        </button>
                      ))}
                      <button onClick={() => Br(plan.root)}>
                        Return to root
                      </button>
                    </div>
                  )}
                  <h3>Worst branch</h3>
                  <pre>{json(plan.plan?.worst ?? [])}</pre>
                  <button
                    onClick={() => download(id + "-certificate.json", plan)}
                  >
                    Export certificate
                  </button>
                </>
              )}
            </section>
          )}
          {route === "journal" && (
            <section className="panel">
              <div className="section-title">
                <h2>Historical decisions</h2>
                <div>
                  <button
                    onClick={() => download(id + "-journal.json", events)}
                  >
                    Export JSON
                  </button>
                  <button onClick={() => window.print()}>
                    Print critic report
                  </button>
                </div>
              </div>
              <p>
                Score {s.scoreId} · Model {s.modelId}
              </p>
              <p>
                Preferred policy:{" "}
                {s.preferred ? "followed" : "valid alternative"} · Total{" "}
                {s.energy}, {s.loss}
              </p>
              <div className="journal-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Beat</th>
                      <th>Pose</th>
                      <th>Accepted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.version}>
                        <td>
                          <button onClick={() => setAt(String(e.version))}>
                            v{e.version}
                          </button>
                        </td>
                        <td>{e.actor}</td>
                        <td>{e.command.action}</td>
                        <td>{e.snapshot.tick}</td>
                        <td>{csv(e.snapshot.cells)}</td>
                        <td>{new Date(e.at).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {route === "lighting" && (
            <section className="panel">
              <h2>Lighting laboratory</h2>
              <div className="control-row">
                <button
                  onClick={() => run(async () => Li(await api("api/lighting")))}
                >
                  Model evaluation
                </button>
                <button
                  onClick={() =>
                    run(async () => Ex(await api("api/caretaker")))
                  }
                >
                  Caretaker experiment
                </button>
              </div>
              {lighting && (
                <>
                  <p>
                    Selected: {lighting.selected} · {lighting.training} fitting
                    / {lighting.selection} validation / {lighting.evaluation}{" "}
                    test observations
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Test count</th>
                        <th>Brier score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lighting.final.map((m) => (
                        <tr key={m.version}>
                          <td>{m.version}</td>
                          <td>{m.n}</td>
                          <td>{m.brier.toFixed(5)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h3>Calibration bands</h3>
                  {lighting.final
                    .find((m) => m.version === lighting.selected)
                    .bands.map((b) => (
                      <p key={b.lower}>
                        {b.lower}–{b.upper} ·{" "}
                        {b.n
                          ? "n=" +
                            b.n +
                            ", predicted " +
                            b.predicted.toFixed(3) +
                            ", observed " +
                            b.observed.toFixed(3)
                          : "Empty"}
                      </p>
                    ))}
                  <p>
                    Worst evaluation session: {lighting.poor.batch}, Brier{" "}
                    {lighting.poor.brier.toFixed(3)}
                  </p>
                </>
              )}
              {experiment && (
                <>
                  <h3>Two exposures: opening & next</h3>
                  <p>
                    Opening marks: {csv(experiment.opening.wall.fresh)}. Full
                    execution leaves the old mark behind for one beat, creating
                    the forbidden seal. A stall changes the realised image; the
                    operator receipt identifies which photograph is possible.
                  </p>
                  <div className="screens">
                    {[
                      ["Opening", experiment.opening.wall],
                      ["Full execution", experiment.execution.analysis.wall],
                      ["Stall A", experiment.stall.analysis.wall],
                    ].map(([n, w]) => (
                      <Grid
                        key={n}
                        title={n}
                        width={5}
                        pixels={w.visible}
                        ghost={[0, 1, 2]}
                        persistent={w.persistent}
                        both={w.both}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <Studio />
    </HashRouter>
  </Provider>,
);
