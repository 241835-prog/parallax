import {
  DataSource,
  Entity,
  Column,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";
import {
  Injectable,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { createClient } from "redis";
import { Command, State, decide, opening, view, validateCommand } from "./show";
import { Counter } from "prom-client";
@Entity()
export class Show {
  @PrimaryColumn() id!: string;
  @Column("simple-json") state!: State;
}
@Entity()
@Index(["show", "version"], { unique: true })
@Index(["show", "key"], { unique: true })
export class Decision {
  @PrimaryGeneratedColumn() seq!: number;
  @Column() show!: string;
  @Column() version!: number;
  @Column() actor!: string;
  @Column() key!: string;
  @Column("simple-json") command!: Command;
  @Column("simple-json") snapshot!: State;
  @Column() at!: string;
  @Column({ default: "legacy" }) requestId!: string;
}
function canonical(value: any): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.keys(value)
        .filter((k) => value[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(value[k]))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
const url = process.env.DATABASE_URL;
const common = { entities: [Show, Decision], synchronize: !url };
export const db = new DataSource(
  url
    ? { type: "postgres", url, ...common }
    : {
        type: "sqljs",
        location: process.env.DB_FILE || "parallax.sqlite",
        autoSave: true,
        ...common,
      },
);
const hits = new Counter({
  name: "parallax_cache_reads_total",
  help: "Read paths",
  labelNames: ["result"],
});
const commits = new Counter({
  name: "parallax_decisions_total",
  help: "Decisions",
  labelNames: ["action"],
});
const cache = process.env.REDIS_URL
  ? createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true })
  : null;
cache?.on("error", () => console.warn("Cache offline"));
export async function init() {
  await db.initialize();
  if (url)
    await db.transaction(async (m) => {
      await m.query("SELECT pg_advisory_xact_lock(7352661)");
      await m.query(
        "CREATE TABLE IF NOT EXISTS parallax_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
      );
      await m.query(
        "CREATE TABLE IF NOT EXISTS show (id varchar PRIMARY KEY,state text NOT NULL)",
      );
      await m.query(
        'CREATE TABLE IF NOT EXISTS decision (seq serial PRIMARY KEY,show varchar NOT NULL REFERENCES show(id),version integer NOT NULL CHECK(version>0),actor varchar NOT NULL,key varchar NOT NULL,command text NOT NULL,snapshot text NOT NULL,"at" varchar NOT NULL,UNIQUE(show,version),UNIQUE(show,key))',
      );
      await m.query(
        "INSERT INTO parallax_migrations(version) VALUES (1) ON CONFLICT DO NOTHING",
      );
      await m.query(
        "CREATE OR REPLACE FUNCTION immutable_decision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Historical journal is immutable'; END; $$",
      );
      await m.query("DROP TRIGGER IF EXISTS decision_immutable ON decision");
      await m.query(
        "CREATE TRIGGER decision_immutable BEFORE UPDATE OR DELETE ON decision FOR EACH ROW EXECUTE FUNCTION immutable_decision()",
      );
      await m.query(
        "INSERT INTO parallax_migrations(version) VALUES (2) ON CONFLICT DO NOTHING",
      );
      await m.query(
        `ALTER TABLE decision ADD COLUMN IF NOT EXISTS "requestId" varchar NOT NULL DEFAULT 'legacy'`,
      );
      await m.query(
        "INSERT INTO parallax_migrations(version) VALUES (3) ON CONFLICT DO NOTHING",
      );
    });
  if (cache)
    void cache.connect().catch(() => console.warn("Cache unavailable"));
}
@Injectable()
export class Ledger {
  private tail = Promise.resolve();
  async events(id: string) {
    return db
      .getRepository(Decision)
      .find({ where: { show: id }, order: { version: "ASC" } });
  }
  async read(id: string, cut?: number) {
    const latest = (await db.getRepository(Show).findOneBy({ id }))?.state;
    let state = latest ?? opening();
    const version = cut ?? state.version;
    if (!Number.isInteger(version) || version < 0 || version > state.version)
      throw new BadRequestException("Unknown version");
    const k = "show:" + id + ":v" + version;
    const cached = cache?.isReady ? await cache.get(k).catch(() => null) : null;
    if (cached) {
      hits.inc({ result: "hit" });
      return JSON.parse(cached);
    }
    hits.inc({ result: "miss" });
    if (version === 0 && latest) state = opening(latest.score, latest.model);
    else if (version !== state.version)
      state = (await db
        .getRepository(Decision)
        .findOneBy({ show: id, version }))!.snapshot;
    const data = view(state);
    if (cache?.isReady && version > 0)
      await cache.set(k, JSON.stringify(data), { EX: 60 }).catch(() => null);
    return data;
  }
  async apply(id: string, c: Command, actor: string, requestId = "local") {
    validateCommand(c);
    let accepted = false;
    const run = () =>
      db.transaction(async (manager) => {
        const repo = manager.getRepository(Show);
        if (url)
          await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
            id,
          ]);
        let show = await repo.findOne({
          where: { id },
          ...(url ? { lock: { mode: "pessimistic_write" as const } } : {}),
        });
        if (!show) show = repo.create({ id, state: opening() });
        const journal = manager.getRepository(Decision);
        const prev = await journal.findOneBy({ show: id, key: c.key });
        if (prev) {
          if (prev.actor !== actor || canonical(prev.command) !== canonical(c))
            throw new ConflictException("Key taken");
          return view(prev.snapshot);
        }
        show.state = decide(show.state, c, actor);
        await repo.save(show);
        await journal.insert({
          show: id,
          version: show.state.version,
          key: c.key,
          actor,
          command: c,
          snapshot: show.state,
          at: new Date().toISOString(),
          requestId,
        });
        accepted = true;
        return view(show.state);
      });
    const op = url ? run() : this.tail.then(run);
    if (!url)
      this.tail = op.then(
        () => {},
        () => {},
      );
    const state = await op;
    if (accepted) commits.inc({ action: c.action });
    return state;
  }
}
