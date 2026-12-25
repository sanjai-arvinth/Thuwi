#!/usr/bin/env node
/**
 * Manage Thuwi accounts from the command line, without opening public sign-up.
 *
 *   node scripts/user.mjs add <username> [password]     create an account (random password if omitted)
 *   node scripts/user.mjs passwd <username> [password]  set a new password (signs that account out everywhere)
 *   node scripts/user.mjs list                          list accounts
 *
 * In Docker:  docker exec thuwi node scripts/user.mjs add alice
 * Locally:    node scripts/user.mjs add alice          (uses DATA_DIR / DATABASE_URL, default ./data)
 *
 * A new account starts empty; its database is created on first login. With a cloud vault
 * configured, the account is uploaded to the vault on its first sync (log in once on this server).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { createClient } from "@libsql/client";

const scrypt = promisify(crypto.scrypt);
const PARAMS = { N: 16384, r: 8, p: 1 };
const USERNAME = /^[a-z0-9][a-z0-9_.-]{2,31}$/;

function dataDir() {
  if (process.env.DATA_DIR) return path.resolve(process.env.DATA_DIR);
  const url = process.env.DATABASE_URL ?? "file:./data/thuwi.db";
  return path.dirname(path.resolve(url.replace(/^file:/, "")));
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 32, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** 16 characters from an unambiguous alphabet (~94 bits). */
function randomPassword() {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(16);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function checkPassword(pw) {
  if (pw.length < 8 || pw.length > 200) fail("password must be 8–200 characters");
}

async function db() {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const c = createClient({ url: `file:${path.join(dir, "accounts.db")}` });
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
}

const [cmd, nameIn, pwIn] = process.argv.slice(2);
const username = (nameIn ?? "").trim().toLowerCase();

if (cmd === "list") {
  const c = await db();
  const r = await c.execute("select id, username, created_at, last_login_at from accounts order by id");
  if (!r.rows.length) console.log("No accounts yet.");
  for (const row of r.rows) {
    const last = row.last_login_at ? new Date(Number(row.last_login_at)).toISOString().slice(0, 16) : "never";
    console.log(`${String(row.id).padStart(3)}  ${String(row.username).padEnd(32)}  last login: ${last}`);
  }
} else if (cmd === "add" || cmd === "passwd") {
  if (!USERNAME.test(username)) fail("username must be 3–32 characters: letters, numbers, . _ - (starting with a letter or number)");
  const password = pwIn ?? randomPassword();
  checkPassword(password);
  const c = await db();
  const existing = await c.execute({ sql: "select id from accounts where username = ?", args: [username] });
  const hash = await hashPassword(password);
  if (cmd === "add") {
    if (existing.rows.length) fail(`"${username}" already exists (use passwd to change its password)`);
    await c.execute({
      sql: "insert into accounts (username, password_hash, created_at) values (?, ?, ?)",
      args: [username, hash, Date.now()],
    });
    console.log(`Created account "${username}".`);
  } else {
    if (!existing.rows.length) fail(`no account "${username}"`);
    await c.execute({
      sql: "update accounts set password_hash = ?, session_version = session_version + 1 where username = ?",
      args: [hash, username],
    });
    console.log(`Password changed for "${username}" (all its sessions were signed out).`);
  }
  if (!pwIn) console.log(`Password: ${password}`);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(2, 13).join("\n"));
  process.exit(cmd ? 1 : 0);
}
