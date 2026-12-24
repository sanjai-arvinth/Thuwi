import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { createClient, type Client } from "@libsql/client";
import { dataDir } from "@/db";

/**
 * Accounts live in their own small database (<data>/accounts.db), apart from anyone's data.
 * Passwords are stored only as scrypt hashes (salted, memory-hard).
 */

export interface Account {
  id: number;
  username: string;
  passwordHash: string;
  sessionVersion: number;
  createdAt: number;
  lastLoginAt: number | null;
  /** Cloud vault bookkeeping: hash + time of the snapshot we last pushed or pulled. */
  cloudSha: string | null;
  cloudSyncedAt: number | null;
  cloudError: string | null;
}

const g = globalThis as unknown as { __thuwiAccounts?: Promise<Client> };

function accountsDb(): Promise<Client> {
  return (g.__thuwiAccounts ??= (async () => {
    fs.mkdirSync(dataDir(), { recursive: true });
    const c = createClient({ url: `file:${path.join(dataDir(), "accounts.db")}` });
    await c.executeMultiple(`
      create table if not exists accounts (
        id integer primary key autoincrement,
        username text not null unique collate nocase,
        password_hash text not null,
        session_version integer not null default 1,
        created_at integer not null,
        last_login_at integer,
        cloud_sha text,
        cloud_synced_at integer,
        cloud_error text
      );
    `);
    return c;
  })().catch((e) => {
    g.__thuwiAccounts = undefined;
    throw e;
  }));
}

function toAccount(r: Record<string, unknown>): Account {
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    id: Number(r.id),
    username: String(r.username),
    passwordHash: String(r.password_hash),
    sessionVersion: Number(r.session_version),
    createdAt: Number(r.created_at),
    lastLoginAt: num(r.last_login_at),
    cloudSha: (r.cloud_sha as string | null) ?? null,
    cloudSyncedAt: num(r.cloud_synced_at),
    cloudError: (r.cloud_error as string | null) ?? null,
  };
}

export async function countAccounts() {
  const r = await (await accountsDb()).execute("select count(*) as n from accounts");
  return Number(r.rows[0]?.n ?? 0);
}

export async function listAccounts(): Promise<Account[]> {
  const r = await (await accountsDb()).execute("select * from accounts order by id");
  return r.rows.map((row) => toAccount(row as Record<string, unknown>));
}

export async function getAccount(id: number): Promise<Account | null> {
  const r = await (await accountsDb()).execute({ sql: "select * from accounts where id = ?", args: [id] });
  return r.rows[0] ? toAccount(r.rows[0] as Record<string, unknown>) : null;
}

export async function findAccount(username: string): Promise<Account | null> {
  const r = await (await accountsDb()).execute({ sql: "select * from accounts where username = ?", args: [normalizeUsername(username)] });
  return r.rows[0] ? toAccount(r.rows[0] as Record<string, unknown>) : null;
}

/** Usernames are case-insensitive and also name folders and cloud keys, so keep them plain. */
export function normalizeUsername(u: string) {
  return u.trim().toLowerCase();
}

export function validateUsername(u: string) {
  const n = normalizeUsername(u);
  if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(n)) {
    return "Username: 3–32 characters, letters, numbers, dot, dash or underscore";
  }
  return null;
}

export function validatePassword(p: string) {
  if (p.length < 8) return "Password must be at least 8 characters";
  if (p.length > 200) return "Password is too long";
  return null;
}

export async function insertAccount(username: string, passwordHash: string): Promise<Account> {
  const c = await accountsDb();
  const r = await c.execute({
    sql: "insert into accounts (username, password_hash, created_at) values (?, ?, ?) returning *",
    args: [normalizeUsername(username), passwordHash, Date.now()],
  });
  return toAccount(r.rows[0] as Record<string, unknown>);
}

export async function updateAccount(id: number, patch: Partial<Pick<Account, "passwordHash" | "lastLoginAt" | "cloudSha" | "cloudSyncedAt" | "cloudError">> & { bumpSession?: boolean }) {
  const cols: Record<string, string> = {
    passwordHash: "password_hash",
    lastLoginAt: "last_login_at",
    cloudSha: "cloud_sha",
    cloudSyncedAt: "cloud_synced_at",
    cloudError: "cloud_error",
  };
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  for (const [k, col] of Object.entries(cols)) {
    if (k in patch) {
      sets.push(`${col} = ?`);
      args.push((patch as Record<string, string | number | null>)[k]);
    }
  }
  if (patch.bumpSession) sets.push("session_version = session_version + 1");
  if (!sets.length) return;
  await (await accountsDb()).execute({ sql: `update accounts set ${sets.join(", ")} where id = ?`, args: [...args, id] });
}

// ─── Passwords ─────────────────────────────────────────────────────────────

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const PARAMS = { N: 16384, r: 8, p: 1 };

/** "scrypt$N$r$p$<salt b64>$<hash b64>" */
export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 32, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [alg, N, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const got = await scrypt(password, Buffer.from(salt, "base64"), expected.length, { N: Number(N), r: Number(r), p: Number(p) });
  return got.length === expected.length && crypto.timingSafeEqual(got, expected);
}

/**
 * Sign-up is open unless ALLOW_SIGNUP=false. That also blocks the very first sign-up, so a
 * fresh public server can't be claimed by a stranger: you log in with your cloud account instead.
 */
export function signupAllowed() {
  return process.env.ALLOW_SIGNUP !== "false";
}
