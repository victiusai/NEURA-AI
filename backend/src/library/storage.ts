import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";

const bucketName = "neura-ai";

function createUserClient(accessToken: string) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function createSignedUploadPath(userId: string, accessToken: string, fileName: string) {
  const client = createUserClient(accessToken);
  if (!client) throw Object.assign(new Error("STORAGE_NOT_CONFIGURED"), { statusCode: 503 });
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
  const { data, error } = await client.storage
    .from(bucketName)
    .createSignedUploadUrl(path);
  if (error) throw Object.assign(new Error("STORAGE_ERROR"), { statusCode: 502 });
  return { bucket: bucketName, path, signedUrl: data.signedUrl, token: data.token };
}
