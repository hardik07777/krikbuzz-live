import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { Router, type Request, type RequestHandler } from "express";
import { z } from "zod";
import type { User } from "@krikbuzz/shared";
import { HttpError } from "../errors.js";

const derive = promisify(scrypt);
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8).max(128);
const signupSchema = z.object({ email: emailSchema, password: passwordSchema, name: z.string().trim().min(1).max(60) });
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
type UserRow = { id: string; email: string; name: string; role: User["role"]; password_hash: string };
const toUser = (row: UserRow): User => ({ id: row.id, email: row.email, name: row.name, role: row.role });
const encodedHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password: string, hash: string) {
  const [algorithm, salt, expected] = hash.split(":");
  if (algorithm !== "scrypt" || !salt || !expected || !/^[a-f0-9]{128}$/.test(expected)) return false;
  const key = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(key, Buffer.from(expected, "hex"));
}

function signToken(id: string, secret: string) {
  const iat = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ sub: id, iat, exp: iat + 7 * 24 * 3600, iss: "krikbuzz-live" })).toString("base64url");
  const body = `${encodedHeader}.${payload}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
function readToken(token: string, secret: string): string {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== encodedHeader || token.length > 2048) throw new HttpError(401, "Invalid token");
  const signature = createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const supplied = Buffer.from(parts[2], "base64url");
  if (supplied.length !== signature.length || !timingSafeEqual(signature, supplied)) throw new HttpError(401, "Invalid token");
  try {
    const p = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    if (p.iss !== "krikbuzz-live" || typeof p.sub !== "string" || !Number.isInteger(p.exp) || p.exp <= Date.now() / 1000) throw new Error();
    return p.sub;
  } catch { throw new HttpError(401, "Invalid or expired token"); }
}

export function createAuth(db: DatabaseSync, secret: string) {
  const byEmail = (email: string) => db.prepare("SELECT * FROM users WHERE email=?").get(email) as UserRow | undefined;
  const byId = (id: string) => db.prepare("SELECT * FROM users WHERE id=?").get(id) as UserRow | undefined;
  const user = (req: Request): User => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new HttpError(401, "Sign in required");
    const row = byId(readToken(token, secret));
    if (!row) throw new HttpError(401, "User not found");
    return toUser(row);
  };
  const authenticate: RequestHandler = (req, res, next) => { try { res.locals.user = user(req); next(); } catch (err) { next(err); } };
  const admin: RequestHandler = (req, res, next) => {
    try { const u = user(req); if (u.role !== "admin") throw new HttpError(403, "Admin only"); res.locals.user = u; next(); } catch (err) { next(err); }
  };
  const router = Router();
  // Limit expensive password hashing and brute-force attempts per IP.
  const attempts = new Map<string, { n: number; reset: number }>();
  const limit: RequestHandler = (req, _res, next) => {
    const now = Date.now(), ip = req.ip ?? "unknown";
    if (attempts.size > 2000) for (const [key, entry] of attempts) if (entry.reset <= now) attempts.delete(key);
    const item = attempts.get(ip);
    const entry = !item || item.reset <= now ? { n: 0, reset: now + 60_000 } : item;
    entry.n++; attempts.set(ip, entry);
    if (entry.n > 120) return next(new HttpError(429, "Too many login attempts. Try again soon."));
    next();
  };
  router.post("/signup", limit, async (req, res) => {
    const { email, password, name } = signupSchema.parse(req.body);
    if (byEmail(email)) throw new HttpError(409, "Email is already registered");
    const id = randomUUID(), hash = await hashPassword(password);
    try {
      db.prepare("INSERT INTO users(id,email,name,password_hash,role,created_at) VALUES(?,?,?,?,?,?)").run(id,email,name,hash,"fan",new Date().toISOString());
    } catch (err) { if (byEmail(email)) throw new HttpError(409, "Email is already registered"); throw err; }
    res.status(201).json({ token: signToken(id, secret), user: toUser(byId(id)!) });
  });
  router.post("/login", limit, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const row = byEmail(email);
    // Use an equivalent derivation even for an unknown account.
    const valid = await verifyPassword(password, row?.password_hash ?? `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`);
    if (!row || !valid) throw new HttpError(401, "Invalid email or password");
    res.json({ token: signToken(row.id, secret), user: toUser(row) });
  });
  router.get("/me", authenticate, (_req, res) => res.json({ user: res.locals.user }));
  async function seedAdmin(email?: string, password?: string) {
    if (!email || !password) return;
    const existing = byEmail(email.toLowerCase());
    if (existing) { if (existing.role !== "admin") throw new Error("Admin email is already registered as a fan; choose another admin email."); return; }
    const hash = await hashPassword(password);
    db.prepare("INSERT OR IGNORE INTO users(id,email,name,password_hash,role,created_at) VALUES(?,?,?,?,?,?)").run(randomUUID(),email.toLowerCase(),"Match Admin",hash,"admin",new Date().toISOString());
    if(byEmail(email.toLowerCase())?.role!=="admin")throw new Error("Admin email belongs to a fan");
  }
  return { router, authenticate, admin, user, seedAdmin };
}
