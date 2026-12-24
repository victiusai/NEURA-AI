import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const migrations = [
  ["database/migrations/001_initial.sql", "supabase/migrations/20261224100000_initial.sql"],
  ["database/migrations/002_private_storage.sql", "supabase/migrations/20261224100100_private_storage.sql"]
];

await mkdir(resolve(root, "supabase/migrations"), { recursive: true });

for (const [source, destination] of migrations) {
  const sourcePath = resolve(root, source);
  const destinationPath = resolve(root, destination);
  const sourceContents = await readFile(sourcePath);

  try {
    const existing = await readFile(destinationPath);
    if (!existing.equals(sourceContents)) {
      throw new Error(`Migration copy differs from its source: ${destination}`);
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(destinationPath, sourceContents, { flag: "wx" });
    console.log(`Prepared ${destination}`);
  }
}
