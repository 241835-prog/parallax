import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Module,
  Param,
  Query,
  Req,
  Injectable,
  ExecutionContext,
  BadRequestException,
  UnauthorizedException,
  ValidationPipe,
  Header,
  ServiceUnavailableException,
} from "@nestjs/common";
import { static as files, Request, Response, NextFunction } from "express";
import { compare, hashSync } from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID, randomBytes } from "node:crypto";
import { hostname } from "node:os";
import { collectDefaultMetrics, register, Histogram } from "prom-client";
import { init, db, Ledger } from "./store";
import { Command, Login, PreviewInput, ScoreInput } from "./show";
import { Worker } from "node:worker_threads";
import { join } from "node:path";
import {
  score,
  scores,
  model,
  analyse,
  preview,
  options,
  caretaker,
  probability,
  placements,
} from "./stage";
const instance = process.env.INSTANCE_ID || hostname();
function work(kind: string, state?: unknown, input?: unknown) {
  return new Promise<any>((resolve, reject) => {
    const w = new Worker(join(__dirname, "planner-worker.js"), {
      workerData: { kind, state, input },
    });
    const timeout = setTimeout(() => {
      void w.terminate();
      reject(
        new ServiceUnavailableException("Calculation exceeded time budget"),
      );
    }, 120000);
    w.once("message", (m) => {
      clearTimeout(timeout);
      void w.terminate();
      m.error ? reject(new BadRequestException(m.error)) : resolve(m.result);
    });
    w.once("error", (e) => {
      clearTimeout(timeout);
      reject(e);
    });
  });
}
const secret = process.env.JWT_SECRET || randomBytes(48).toString("hex");
if (
  process.env.DATABASE_URL &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
)
  throw new Error("Set a shared signing key");
const credentials = new Map(
  ["director", "operator", "critic"].map((role) => {
    const pass = process.env[role.toUpperCase() + "_PASSWORD"];
    if (process.env.DATABASE_URL && !pass)
      throw new Error("Configure role passwords");
    return [role, hashSync(pass || role + "-local", 10)];
  }),
);
const auth = { issuer: "parallax", audience: "console" };
const latency = new Histogram({
  name: "parallax_http_seconds",
  help: "HTTP latency",
  labelNames: ["method", "status"],
  buckets: [0.005, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});
collectDefaultMetrics();
@Injectable()
class Session {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    try {
      const payload = jwt.verify(
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        secret,
        { ...auth, algorithms: ["HS256"] },
      );
      if (
        typeof payload === "string" ||
        !["director", "operator", "critic"].includes(String(payload.sub))
      )
        throw Error("Invalid subject");
      req.actor = payload.sub;
    } catch {
      throw new UnauthorizedException();
    }
    if (req.params.id && !/^[a-z0-9-]{1,40}$/.test(req.params.id))
      throw new BadRequestException("Invalid show");
    return true;
  }
}
@Controller()
class Public {
  @Get("health") async health() {
    await db.query("SELECT 1");
    return { ok: true, node: instance };
  }
  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4")
  metrics() {
    return register.metrics();
  }
  @Post("login") async login(@Body() input: Login) {
    if (!(await compare(input.password, credentials.get(input.name)!)))
      throw new UnauthorizedException();
    return {
      role: input.name,
      token: jwt.sign({}, secret, {
        ...auth,
        subject: input.name,
        expiresIn: "45m",
      }),
    };
  }
}
@Controller("api")
@UseGuards(Session)
class ConsoleApi {
  constructor(private readonly ledger: Ledger) {}
  @Get("score") score() {
    return { ...score, model, scores };
  }
  @Get("show/:id/plan") async plan(
    @Param("id") id: string,
    @Query("at") at?: string,
  ) {
    const state = await this.ledger.read(
      id,
      at === undefined ? undefined : Number(at),
    );
    return { ...(await work("plan", state)), version: state.version };
  }
  @Get("show/:id/analysis") async analysis(
    @Param("id") id: string,
    @Query("at") at?: string,
  ) {
    const s = await this.ledger.read(
      id,
      at === undefined ? undefined : Number(at),
    );
    return {
      ...analyse(s),
      targets: options(s),
      placements: s.score.cues.map((c: import("./stage").Cue) => ({
        tick: c.tick,
        ...placements(s.score, c),
      })),
    };
  }
  @Post("show/:id/check") async check(
    @Param("id") id: string,
    @Body() input: PreviewInput,
    @Query("at") at?: string,
  ) {
    const s = await this.ledger.read(
      id,
      at === undefined ? undefined : Number(at),
    );
    return preview(s, input.target, input.stall);
  }
  @Post("score/analyse") scoreAnalysis(@Body() input: ScoreInput) {
    return work("score", undefined, input.score);
  }
  @Post("score/concession") concession(@Body() input: ScoreInput) {
    return work("revision", undefined, input.score);
  }
  @Get("caretaker") caretaker() {
    return caretaker();
  }
  @Get("lighting") lighting() {
    return JSON.parse(
      require("node:fs").readFileSync("data/calibration.json", "utf8"),
    );
  }
  @Get("lighting/predict") predict(
    @Query("contrast") c: string,
    @Query("focus") f: string,
    @Query("haze") h: string,
  ) {
    const x = { contrast: Number(c), focus: Number(f), haze: Number(h) };
    if (
      [c, f, h].some((v) => v === undefined) ||
      Object.values(x).some((v) => !Number.isFinite(v))
    )
      throw new BadRequestException("Invalid features");
    return { probability: probability(x), model: model.version };
  }
  @Get("show/:id") state(@Param("id") id: string, @Query("at") at?: string) {
    return this.ledger.read(id, at === undefined ? undefined : Number(at));
  }
  @Get("show/:id/events") events(@Param("id") id: string) {
    return this.ledger.events(id);
  }
  @Post("show/:id") command(
    @Param("id") id: string,
    @Body() c: Command,
    @Req() req: Request & { actor: string; requestId: string },
  ) {
    return this.ledger.apply(id, c, req.actor, req.requestId);
  }
}
@Module({ controllers: [Public, ConsoleApi], providers: [Session, Ledger] })
class App {}
async function main() {
  await init();
  const app = await NestFactory.create(App);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    const request = randomUUID(),
      stop = latency.startTimer();
    (req as Request & { requestId: string }).requestId = request;
    res.setHeader("X-Request-Id", request);
    res.setHeader("X-Node", instance);
    res.setHeader("X-Release", process.env.RELEASE_ID || "local");
    res.on("finish", () => {
      const seconds = stop({
        method: req.method,
        status: String(res.statusCode),
      });
      console.log(
        JSON.stringify({
          request,
          node: instance,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          seconds,
        }),
      );
    });
    next();
  });
  app.use(files("public"));
  await app.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "0.0.0.0",
  );
}
void main();
