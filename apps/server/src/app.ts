import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";
import type { DatabaseSync } from "node:sqlite";
import type { HealthResponse } from "@krikbuzz/shared";
import { config } from "./config.js";
import { openStore, getSecret } from "./db/store.js";
import { createAuth } from "./auth/auth.js";
import { errorHandler } from "./errors.js";
import { createMatches } from "./matches/matches.js";

export function createApp(db: DatabaseSync = openStore(":memory:"), secret = getSecret(db, config.JWT_SECRET)) {
  const app = express();
  const auth = createAuth(db, secret), matches=createMatches(db);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.CLIENT_URL }));
  app.use(express.json({ limit: "32kb" }));
  app.get("/api/health", (_req, res) => {
    const response: HealthResponse = { status: "ok" };
    res.json(response);
  });
  app.use("/api/auth", auth.router);
  app.get("/api/matches",(_req,res)=>res.json({matches:matches.list()}));
  app.get("/api/matches/:id", (req,res)=>res.json({score:matches.score(req.params.id),balls:matches.latest(req.params.id)}));
  app.get("/api/matches/:id/balls",(req,res)=>{
    const since=z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0).parse(req.query.since);
    res.json({balls:matches.balls(req.params.id,since)});
  });
  app.post("/api/matches/:id/simulate",auth.admin,(req,res)=>res.json({ball:matches.deliver(String(req.params.id)).event}));
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);
  return app;
}
