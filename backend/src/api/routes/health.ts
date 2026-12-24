import type { FastifyInstance } from "fastify";
import { aiProvider } from "../../ai/index.js";
import { env } from "../../config/env.js";
import { getPremiumStatus } from "../../premium/stripe.js";

export function registerHealthRoutes(app: FastifyInstance) {
  app.get("/api/health", async () => ({
    status: "ok",
    service: "neura-ai",
    timestamp: new Date().toISOString()
  }));

  app.get("/api/status", async () => ({
    ai: await aiProvider.status(),
    premium: getPremiumStatus()
  }));

  app.get("/api/public-config", async () => ({
    supabase: {
      configured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
      url: env.SUPABASE_URL ?? null,
      anonKey: env.SUPABASE_ANON_KEY ?? null
    }
  }));
}
