import path from "node:path";

/** The original single-user database URL; its folder is the data folder. */
export function databaseUrl() {
  return process.env.DATABASE_URL || "file:./data/thuwi.db";
}

/** Where accounts.db, the session secret and users/ live (Docker: /app/data, a volume). */
export function dataDir() {
  if (process.env.DATA_DIR) return path.resolve(process.env.DATA_DIR);
  const url = databaseUrl();
  return path.dirname(path.resolve(url.startsWith("file:") ? url.slice("file:".length) : "./data/thuwi.db"));
}
