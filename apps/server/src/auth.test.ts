import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "./app.js";
import { openStore, getSecret } from "./db/store.js";
import { createAuth } from "./auth/auth.js";

test("signup, login, JWT, duplicate and role escalation", async () => {
  const db = openStore(":memory:");
  const secret = getSecret(db);
  const app = createApp(db, secret);
  const sample = { email:"fan@example.com", password:"password123", name:"Fan", role:"admin" };
  const signup = await request(app).post("/api/auth/signup").send(sample);
  assert.equal(signup.status,201); assert.equal(signup.body.user.role,"fan"); assert.ok(signup.body.token);
  assert.ok(!("passwordHash" in signup.body.user));
  const row = db.prepare("SELECT password_hash FROM users").get()!;
  assert.notEqual(row.password_hash,sample.password);
  assert.equal((await request(app).post("/api/auth/signup").send(sample)).status,409);
  assert.equal((await request(app).post("/api/auth/login").send({email:sample.email,password:"wrong"})).status,401);
  const login = await request(app).post("/api/auth/login").send({email:sample.email,password:sample.password});
  assert.equal(login.status,200);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization",`Bearer ${login.body.token}`)).body.user.role,"fan");
  assert.equal((await request(app).get("/api/auth/me").set("Authorization","Bearer invalid")).status,401);
  const auth = createAuth(db,secret);
  await auth.seedAdmin("admin@example.com","test-password-1234");
  const admin = await request(app).post("/api/auth/login").send({email:"admin@example.com",password:"test-password-1234"});
  assert.equal(admin.body.user.role,"admin");
  db.close();
});
