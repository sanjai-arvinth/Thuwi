import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { databaseUrl, dataDir } from "@/lib/data-dir";
import * as schema from "./schema";

export { databaseUrl, dataDir };

export type DB = LibSQLDatabase<typeof schema>;

/**
 * One SQLite file per account:  <data>/users/<id>/thuwi.db
 *
 * Every request runs inside `runAsUser(…)` (see server/session.ts), and `db` below
 * resolves to *that* user's database. Code that touches `db` outside a signed-in request
 * throws instead of silently reading someone else's data.
 */
export interface Scope {
  userId: number;
  username: string;
}

type Conn = { client: Client; db: DB };
const g = globalThis as unknown as {
  __thuwiScope?: AsyncLocalStorage<Scope>;
  __thuwiConns?: Map<number, Conn>;
};
// On globalThis: Next can load this module more than once (instrumentation, routes).
const scope = (g.__thuwiScope ??= new AsyncLocalStorage<Scope>());
const conns = (g.__thuwiConns ??= new Map());

/** The pre-accounts database file; the first account to sign up adopts it. */
export function legacyDatabaseFile() {
  const url = databaseUrl();
  return url.startsWith("file:") ? path.resolve(url.slice("file:".length)) : null;
}

export function userDbFile(userId: number) {
  return path.join(dataDir(), "users", String(userId), "thuwi.db");
}

export function runAsUser<T>(s: Scope, fn: () => T): T {
  return scope.run(s, fn);
}

export function currentScope(): Scope {
  const s = scope.getStore();
  if (!s) throw new Error("Not signed in");
  return s;
}

function connect(userId: number): Conn {
  let c = conns.get(userId);
  if (c) return c;
  const file = userDbFile(userId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const client = createClient({ url: `file:${file}` });
  // WAL keeps reads snappy while writes happen.
  void client.execute("PRAGMA journal_mode = WAL;").catch(() => {});
  c = { client, db: drizzle(client, { schema }) };
  conns.set(userId, c);
  return c;
}

/** The signed-in user's database. Connects lazily, so `next build` never touches disk. */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const real = connect(currentScope().userId).db;
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

/** The underlying libSQL client of the signed-in user's database. */
export function rawClient(): Client {
  return connect(currentScope().userId).client;
}

/** Absolute path of the signed-in user's database file. */
export function databaseFile(): string {
  return userDbFile(currentScope().userId);
}

/** Close a user's connection (before their file is replaced); the next query reconnects. */
export function closeUserDb(userId: number) {
  conns.get(userId)?.client.close();
  conns.delete(userId);
}

export { schema };
