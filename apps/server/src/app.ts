import express from "express";
import cors from "cors";
import helmet from "helmet";
import type { HealthResponse } from "@krikbuzz/shared";
import { config } from "./config.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.CLIENT_URL }));
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    const response: HealthResponse = { status: "ok" };
    res.status(200).json(response);
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}
