import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "./app.js";

test("GET /api/health satisfies the exact contract", async () => {
  const response = await request(createApp()).get("/api/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

test("unknown route returns JSON 404", async () => {
  const response = await request(createApp()).get("/api/not-found");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { error: "Not found" });
});

test("health endpoint returns security headers", async () => {
  const response = await request(createApp()).get("/api/health");
  assert.equal(response.headers["x-powered-by"], undefined);
  assert.equal(response.headers["x-content-type-options"], "nosniff");
});
