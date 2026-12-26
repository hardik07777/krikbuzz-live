import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CLIENT_URL: z.string().url().default("http://127.0.0.1:5173"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  DATABASE_PATH: z.string().default("data/krikbuzz.sqlite"),
  JWT_SECRET: z.string().min(32).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(12).optional(),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(250).max(3000).default(2000),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().regex(/^[a-zA-Z0-9._-]+$/).default("gemini-2.5-flash-lite"),
  SIMULATOR_ENABLED: z.enum(["true","false"]).default("true"),
  REDIS_URL: z.string().url().optional(),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default("mailto:admin@example.com"),
  AI_REQUIRED: z.enum(["true", "false"]).default("false")
});
const clean = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
export const config = envSchema.parse(clean);
if (config.NODE_ENV === "production" && !config.JWT_SECRET) throw new Error("JWT_SECRET (32+ characters) is required in production");
if (!!config.ADMIN_EMAIL !== !!config.ADMIN_PASSWORD) throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD");
if (config.AI_REQUIRED === "true" && !config.GEMINI_API_KEY) throw new Error("AI_REQUIRED needs GEMINI_API_KEY");

if (!!config.VAPID_PUBLIC_KEY !== !!config.VAPID_PRIVATE_KEY) throw new Error("Set both VAPID keys");
