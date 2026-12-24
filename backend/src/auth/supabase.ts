import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env.js";

export class AuthConfigurationError extends Error {}

export function createSupabaseClient(): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function requireUser(request: FastifyRequest) {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    const error = new Error("UNAUTHORIZED");
    Object.assign(error, { statusCode: 401 });
    throw error;
  }

  const client = createSupabaseClient();
  if (!client) {
    const error = new AuthConfigurationError("AUTH_NOT_CONFIGURED");
    Object.assign(error, { statusCode: 503 });
    throw error;
  }

  const token = authorization.slice("Bearer ".length);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    const authError = new Error("UNAUTHORIZED");
    Object.assign(authError, { statusCode: 401 });
    throw authError;
  }

  return { user: data.user, accessToken: token };
}
