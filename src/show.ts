import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  IsString,
  Length,
  Matches,
  Min,
  IsOptional,
  IsInt,
  IsIn,
  IsArray,
  IsObject,
} from "class-validator";
import {
  Position,
  Score,
  Model,
  score,
  model,
  analyse,
  inspect,
  recommend,
  validateScore,
  identity,
} from "./stage";
export class Login {
  @IsIn(["director", "operator", "critic"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["open", "queue", "record", "submit", "publish"]) action!: string;
  @IsOptional() @IsArray() @IsInt({ each: true }) target?: number[];
  @IsOptional() @IsInt() @Min(-1) stall?: number;
  @IsOptional() @IsObject() score?: Score;
  @IsOptional() @Matches(/^[a-z0-9-]{1,40}$/) parent?: string;
}
export class PreviewInput {
  @IsArray() @IsInt({ each: true }) target!: number[];
  @IsOptional() @IsInt() @Min(-1) stall?: number;
}
export class ScoreInput {
  @IsObject() score!: Score;
}
export type State = Position & {
  phase: string;
  version: number;
  pending: number[];
  score: Score;
  model: Model;
  parent?: string;
  preferred: boolean;
};
export function opening(sc: Score = score, m: Model = model): State {
  return {
    phase: "Dark",
    version: 0,
    pending: [],
    tick: 0,
    cells: [...sc.home],
    energy: 0,
    loss: 0,
    fault: false,
    score: sc,
    model: m,
    preferred: true,
  };
}
export function validateCommand(c: Command) {
  const fields = Object.keys(c).filter(
    (k) =>
      !["key", "version", "action"].includes(k) && (c as any)[k] !== undefined,
  );
  const allowed =
    c.action === "open"
      ? ["score", "parent"]
      : c.action === "queue"
        ? ["target"]
        : c.action === "record"
          ? ["stall"]
          : [];
  if (
    fields.some((k) => !allowed.includes(k)) ||
    (c.action === "queue" && !Array.isArray(c.target)) ||
    (c.action === "record" && !Number.isInteger(c.stall))
  )
    throw new BadRequestException("Invalid action payload");
}
export function decide(before: State, c: Command, actor: string) {
  validateCommand(c);
  const role =
    c.action === "record"
      ? "operator"
      : c.action === "publish"
        ? "critic"
        : "director";
  if (role !== actor)
    throw new ForbiddenException("This desk cannot perform the action");
  if (c.version !== before.version)
    throw new ConflictException("Version conflict");
  let s = structuredClone(before);
  if (s.phase === "Dark" && c.action === "open") {
    if (c.score) {
      try {
        s = opening(validateScore(c.score), s.model);
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }
    }
    if (c.parent) s.parent = c.parent;
    if (!recommend(s).plan)
      throw new BadRequestException("Score is not guaranteed feasible");
    s.phase = "Live";
  } else if (s.phase === "Live" && c.action === "queue") {
    const p = recommend(s);
    if (!p.allowed.some((t) => JSON.stringify(t) === JSON.stringify(c.target)))
      throw new BadRequestException(
        "Target not admissible for every permitted outcome",
      );
    s.preferred =
      s.preferred &&
      JSON.stringify(p.plan?.target) === JSON.stringify(c.target);
    s.pending = c.target!;
    s.phase = "Pending";
  } else if (s.phase === "Pending" && c.action === "record") {
    const next = inspect(s, s.pending, c.stall);
    if (!next) throw new BadRequestException("Invalid realised frame");
    Object.assign(s, next);
    s.pending = [];
    s.phase = "Live";
  } else if (
    s.phase === "Live" &&
    c.action === "submit" &&
    s.tick === s.score.haze.length &&
    s.cells.every((v, i) => v === s.score.home[i]) &&
    analyse(s).match &&
    !analyse(s).breach
  )
    s.phase = "Review";
  else if (s.phase === "Review" && c.action === "publish")
    s.phase = "Published";
  else throw new ConflictException("Action unavailable");
  s.version++;
  return s;
}
export function view(s: State) {
  return {
    ...s,
    ...analyse(s),
    scoreId: identity(s.score),
    modelId: identity(s.model),
  };
}
