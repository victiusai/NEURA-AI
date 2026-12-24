import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { chmod, lstat, readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const cliPackage = "supabase@3.8.0";
const mode = process.argv[2] ?? "plan";
const applyAuthorized = process.env.SUPABASE_APPLY === "NEURA-AI";

function cli(args) {
  const result = spawnSync("npx", ["--yes", cliPackage, ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) throw result.error;
  const output = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
  if (result.status !== 0) throw new Error(output || `Supabase CLI exited with status ${result.status}`);
  return result.stdout.trim() || result.stderr.trim();
}

function runScript(script) {
  const result = spawnSync(process.execPath, [script], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) throw result.error;
  const output = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
  if (result.status !== 0) throw new Error(output || `Script ${script} exited with status ${result.status}`);
  return output;
}

function projectList(output) {
  try {
    const parsed = JSON.parse(output);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.projects)) return parsed.projects;
    if (Array.isArray(parsed.data)) return parsed.data;
  } catch {
    throw new Error("Supabase CLI project output was not valid JSON.");
  }
  throw new Error("Supabase CLI did not return a project list.");
}

function publicKey(output) {
  const parsed = JSON.parse(output);
  const keys = Array.isArray(parsed) ? parsed : parsed.keys ?? parsed.data ?? [];
  const entry = keys.find(key => /anon|publishable/i.test(String(key.name ?? key.type ?? "")));
  const value = entry?.api_key ?? entry?.apiKey ?? entry?.key;
  if (typeof value !== "string" || value.length < 20) {
    throw new Error("Could not identify the project's public Supabase anon key.");
  }
  return value;
}

async function writeLocalConfig(projectUrl, anonKey) {
  const envPath = resolve(root, ".env");
  let contents = "";
  try {
    const stats = await lstat(envPath);
    if (!stats.isFile()) throw new Error(".env must be a regular file.");
    contents = await readFile(envPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  for (const [name, value] of [["SUPABASE_URL", projectUrl], ["SUPABASE_ANON_KEY", anonKey]]) {
    const matcher = new RegExp(`^${name}=.*$`, "m");
    const line = `${name}=${value}`;
    if (matcher.test(contents)) contents = contents.replace(matcher, line);
    else contents += `${contents && !contents.endsWith("\n") ? "\n" : ""}${line}\n`;
  }

  const tempPath = `${envPath}.tmp-${process.pid}`;
  await writeFile(tempPath, contents, { flag: "wx", mode: 0o600 });
  await chmod(tempPath, 0o600);
  await rename(tempPath, envPath);
}

async function confirmApply() {
  if (applyAuthorized) return true;
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Non-interactive apply requires SUPABASE_APPLY=NEURA-AI after reviewing the printed dry-run plan.");
  }

  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await readline.question("Type NEURA-AI to apply the migrations shown above: ");
    return answer === "NEURA-AI";
  } finally {
    readline.close();
  }
}

async function main() {
  if (!["plan", "apply"].includes(mode)) throw new Error("Usage: node scripts/setup-supabase.mjs [plan|apply]");

  const projects = projectList(cli(["projects", "list", "--output", "json"]));
  const matches = projects.filter(project =>
    String(project.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "neuraai"
  );
  if (matches.length !== 1) {
    throw new Error(matches.length === 0
      ? "No project named NEURA AI was found in the authorized Supabase account."
      : "Several Supabase projects match NEURA AI; refusing to choose a project automatically.");
  }

  const project = matches[0];
  const projectRef = project.id ?? project.ref ?? project.project_ref;
  if (typeof projectRef !== "string" || !/^[a-z0-9]{20}$/.test(projectRef)) {
    throw new Error("NEURA AI project reference is missing or invalid.");
  }

  let linkedRef = null;
  try {
    linkedRef = (await readFile(resolve(root, "supabase/.temp/project-ref"), "utf8")).trim();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (linkedRef && linkedRef !== projectRef) {
    throw new Error(`The current workspace is not linked to the discovered NEURA AI project (${projectRef}). Link this project, then retry.`);
  }
  if (!linkedRef) {
    console.log("No local link metadata found; all remote operations will use the explicitly discovered NEURA AI project ref.");
  }

  const projectUrl = `https://${projectRef}.supabase.co`;
  const anonKey = publicKey(cli([
    "projects", "api-keys", `--remote=${projectRef}`, "--output", "json"
  ]));
  const authSettingsResponse = await fetch(`${projectUrl}/auth/v1/settings`, {
    headers: { apikey: anonKey },
    signal: AbortSignal.timeout(15_000)
  });
  if (!authSettingsResponse.ok) {
    throw new Error(`Supabase Auth settings check failed with HTTP ${authSettingsResponse.status}; no migrations were applied.`);
  }
  const authSettings = await authSettingsResponse.json();
  if (authSettings.external?.email?.enabled === false) {
    throw new Error("Email authentication is disabled in this project; no migrations were applied.");
  }

  runScript("scripts/sync-supabase-migrations.mjs");

  const preflight = cli([
    "db", "query", `--remote=${projectRef}`, "--read-only", "--output", "json",
    "--file", "database/migrations/preflight.sql"
  ]);
  console.log("Remote schema compatibility preflight:");
  console.log(preflight);
  if (!preflight.includes("NEURA_AI_PREFLIGHT_OK")) {
    throw new Error("Remote schema has conflicts with the expected NEURA AI schema; migrations were not applied.");
  }

  const migrationHistory = cli(["migration", "list", `--remote=${projectRef}`]);
  const plan = cli(["db", "push", "--dry-run", `--remote=${projectRef}`]);
  console.log("\nRemote migration history:");
  console.log(migrationHistory);
  console.log("\nDry-run plan:");
  console.log(plan);

  if (mode === "plan") {
    console.log("\nPlan only: no remote changes were made. Run `npm run supabase:apply` after reviewing this plan.");
    console.log(`Email signup currently ${authSettings.disable_signup === true ? "disabled" : "enabled"}; no Auth settings were changed.`);
    return;
  }

  if (!await confirmApply()) {
    console.log("Apply cancelled; no remote changes were made.");
    return;
  }

  console.log("\nApplying migrations...");
  console.log(cli(["db", "push", "--yes", `--remote=${projectRef}`]));
  console.log("\nRemote migration history after apply:");
  console.log(cli(["migration", "list", `--remote=${projectRef}`]));

  const verificationSql = `
    with expected_tables(name) as (
      values ('profiles'), ('library_items'), ('ai_usage'), ('subscriptions')
    ),
    tables_check as (
      select count(*) = 4 as ok
      from expected_tables expected
      join pg_tables actual on actual.schemaname = 'public' and actual.tablename = expected.name
      join pg_class relation on relation.relname = actual.tablename
      join pg_namespace namespace on namespace.oid = relation.relnamespace and namespace.nspname = 'public'
      where relation.relrowsecurity
    ),
    expected_policies(schemaname, tablename, policyname, owner_column, storage_policy) as (
      values
        ('public', 'profiles', 'Users read own profile', 'id', false),
        ('public', 'profiles', 'Users update own profile', 'id', false),
        ('public', 'library_items', 'Users manage own library', 'user_id', false),
        ('public', 'ai_usage', 'Users read own AI usage', 'user_id', false),
        ('public', 'subscriptions', 'Users read own subscriptions', 'user_id', false),
        ('storage', 'objects', 'NEURA users upload own files', null, true),
        ('storage', 'objects', 'NEURA users read own files', null, true),
        ('storage', 'objects', 'NEURA users update own files', null, true),
        ('storage', 'objects', 'NEURA users delete own files', null, true)
    ),
    policies_check as (
      select
        count(*) = 9
        and bool_and(
          'authenticated' = any(actual.roles)
          and position('auth.uid()' in (coalesce(actual.qual, '') || coalesce(actual.with_check, ''))) > 0
          and (
            (expected.storage_policy and position('neura-ai' in (coalesce(actual.qual, '') || coalesce(actual.with_check, ''))) > 0)
            or
            (not expected.storage_policy and position(expected.owner_column in (coalesce(actual.qual, '') || coalesce(actual.with_check, ''))) > 0)
          )
        ) as ok
      from expected_policies expected
      join pg_policies actual
        on actual.tablename = expected.tablename
       and actual.policyname = expected.policyname
       and actual.schemaname = expected.schemaname
    ),
    bucket_check as (
      select exists (
        select 1 from storage.buckets where id = 'neura-ai' and public = false
      ) as ok
    )
    select case
      when (select ok from tables_check)
       and (select ok from policies_check)
       and (select ok from bucket_check)
      then 'NEURA_AI_REMOTE_VERIFIED'
      else 'NEURA_AI_REMOTE_VERIFICATION_FAILED'
    end as verification_result;
  `;
  const verification = cli([
    "db", "query", `--remote=${projectRef}`, "--read-only", "--output", "json",
    verificationSql
  ]);
  console.log("\nRemote schema verification:");
  console.log(verification);
  if (!verification.includes("NEURA_AI_REMOTE_VERIFIED")) {
    throw new Error("Remote table, RLS policy, or private bucket verification failed.");
  }
  await writeLocalConfig(projectUrl, anonKey);
  console.log("Local .env updated with Supabase URL and public anon key (mode 0600).");
  console.log(`Email signup currently ${authSettings.disable_signup === true ? "disabled" : "enabled"}; no Auth settings were changed.`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Supabase setup failed.");
  if (/AccessTokenRequiredError|access token not provided/i.test(String(error))) {
    console.error("Supabase CLI authentication is unavailable in this environment. Authenticate here with `npx --yes supabase@3.8.0 login`.");
  }
  process.exitCode = 1;
});
