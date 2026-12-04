import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

let cachedDb: Database.Database | null = null;

function resolveDbPath(): string {
  const envPath = process.env.SCHOOLS_DB_PATH;
  if (envPath && fs.existsSync(/*turbopackIgnore: true*/ envPath)) {
    return envPath;
  }
  const candidates = [
    path.resolve(process.cwd(), "../data/schools.sqlite"),
    path.resolve(process.cwd(), "data/schools.sqlite"),
    "/app/data/schools.sqlite",
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `SQLite database not found. Checked: ${candidates.join(", ")}. Run: python3 etl/run_pipeline.py --mode seed`
  );
}

export function getDb(): Database.Database {
  if (!cachedDb) {
    const dbPath = resolveDbPath();
    cachedDb = new Database(dbPath, { readonly: true, fileMustExist: true });
    cachedDb.pragma("cache_size = -16000"); // 16 MB read page cache
    cachedDb.pragma("temp_store = MEMORY");
  }
  return cachedDb;
}
