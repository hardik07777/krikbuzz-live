import express from "express";
import cors from "cors";
import helmet from "helmet";
import type { DatabaseSync } from "node:sqlite";
import type { HealthResponse } from "@krikbuzz/shared";
import { config } from "./config.js";
import { openStore, getSecret } from "./db/store.js";
import { createAuth } from "./auth/auth.js";
import { errorHandler } from "./errors.js";

export function createApp(db: DatabaseSync = openStore(":memory:"), secret = getSecret(db, config.JWT_SECRET)) {
  const app = express();
  const auth = createAuth(db, secret);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.CLIENT_URL }));
  app.use(express.json({ limit: "32kb" }));
  app.get("/api/health", (_req, res) => {
    const response: HealthResponse = { status: "ok" };
    res.json(response);
  });
  app.use("/api/auth", auth.router);
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);
  return app;
}
