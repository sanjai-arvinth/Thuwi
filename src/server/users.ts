import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { dataDir, legacyDatabaseFile, userDbFile } from "@/db";
import {
  countAccounts,
  findAccount,
  hashPassword,
  insertAccount,
  normalizeUsername,
  signupAllowed,
  updateAccount,
  validatePassword,
  validateUsername,
  verifyPassword,
  type Account,
} from "./accounts";
import { adoptLegacyBackups } from "./backup";
import { asUser } from "./session";
import { cloudEnabled, getCloudAccount, pullCurrentUser, pushAccountRecord, pushCurrentUser, type CloudAccount } from "./vault";

export class AuthError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** The cloud account record, or null. Network trouble → "offline" (local sign-in still works). */
async function cloudLookup(username: string): Promise<CloudAccount | null | "offline"> {
  if (!cloudEnabled()) return null;
  try {
    return await getCloudAccount(username);
  } catch (e) {
    console.warn("[thuwi] cloud unreachable:", e instanceof Error ? e.message : e);
    return "offline";
  }
}

/**
 * Before accounts existed, Thuwi kept one database at DATABASE_URL. The first account
 * to sign up takes it over (data, sounds and all), copied with VACUUM INTO so even
 * un-checkpointed WAL pages come along. The old file is left where it was.
 */
async function adoptLegacyData(userId: number) {
  const legacy = legacyDatabaseFile();
  const marker = path.join(dataDir(), ".legacy-adopted");
  if (!legacy || !fs.existsSync(legacy) || fs.existsSync(marker)) return false;
  const target = userDbFile(userId);
  if (fs.existsSync(target)) return false;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const c = createClient({ url: `file:${legacy}` });
  try {
    const t = await c.execute("select count(*) as n from sqlite_master where type = 'table' and name = 'player'");
    if (!Number(t.rows[0]?.n)) return false;
    await c.execute(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  } finally {
    c.close();
  }
  fs.writeFileSync(marker, `adopted by account ${userId} at ${new Date().toISOString()}\n`);
  return true;
}

let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword("thuwi-timing-equaliser"));

export async function signUp(usernameIn: string, password: string) {
  const username = normalizeUsername(usernameIn);
  const bad = validateUsername(username) ?? validatePassword(password);
  if (bad) throw new AuthError(bad);
  const first = (await countAccounts()) === 0;
  if (!signupAllowed()) throw new AuthError("Sign-up is turned off on this server, so log in instead", 403);
  if (await findAccount(username)) throw new AuthError("That username is taken", 409);
  const remote = await cloudLookup(username);
  if (remote === "offline") throw new AuthError("Can't reach the cloud to check that username, so try again in a moment", 503);
  if (remote) throw new AuthError("That account already exists in your cloud, so log in instead", 409);

  const acc = await insertAccount(username, await hashPassword(password));
  const adopted = first ? await adoptLegacyData(acc.id) : false;
  if (adopted) adoptLegacyBackups(acc.username);
  await asUser(acc, async () => {
    if (process.env.SEED_DEMO_DATA === "true" && !adopted) {
      const { isEmpty, seed } = await import("./seed");
      if (await isEmpty()) await seed();
    }
    if (cloudEnabled()) {
      await pushAccountRecord(acc.id).catch((e) => console.warn("[thuwi] cloud account record:", e));
      await pushCurrentUser({ force: true }).catch((e) => console.warn("[thuwi] first cloud push:", e));
    }
  });
  return { account: acc, adopted };
}

/**
 * Log in. With a cloud vault configured, the cloud's account record is the authority, so an
 * account made on another device (or a password changed there) works here too, and the
 * newest data is pulled in. Without a network connection, the local account still works.
 */
export async function logIn(usernameIn: string, password: string): Promise<{ account: Account; restored: "cloud" | "updated" | null }> {
  const username = normalizeUsername(usernameIn);
  const wrong = new AuthError("Wrong username or password", 401);
  let local = await findAccount(username);
  const remote = await cloudLookup(username);

  if (remote && remote !== "offline") {
    if (!(await verifyPassword(password, remote.passwordHash))) throw wrong;
    if (!local) {
      local = await insertAccount(username, remote.passwordHash);
      await asUser(local, () => pullCurrentUser({ force: true, fresh: true }));
      await updateAccount(local.id, { lastLoginAt: Date.now() });
      return { account: (await findAccount(username))!, restored: "cloud" };
    }
    if (local.passwordHash !== remote.passwordHash) await updateAccount(local.id, { passwordHash: remote.passwordHash });
  } else {
    // Same work whether or not the username exists, so timing doesn't reveal accounts.
    if (!local) {
      await verifyPassword(password, await dummyHash());
      throw wrong;
    }
    if (!(await verifyPassword(password, local.passwordHash))) throw wrong;
  }

  let restored: "updated" | null = null;
  if (remote && remote !== "offline") {
    const r = await asUser(local, () => pullCurrentUser()).catch((e) => {
      console.warn("[thuwi] pull on login failed:", e instanceof Error ? e.message : e);
      return null;
    });
    if (r === "pulled") restored = "updated";
  }
  await updateAccount(local.id, { lastLoginAt: Date.now() });
  return { account: (await findAccount(username))!, restored };
}

export async function changePassword(acc: Account, current: string, next: string) {
  if (!(await verifyPassword(current, acc.passwordHash))) throw new AuthError("Current password is wrong", 401);
  const bad = validatePassword(next);
  if (bad) throw new AuthError(bad);
  const passwordHash = await hashPassword(next);
  // Cloud first: if that fails nothing changes, so the two can't disagree about your password.
  if (cloudEnabled()) await pushAccountRecord(acc.id, { passwordHash });
  await updateAccount(acc.id, { passwordHash, bumpSession: true });
  return (await findAccount(acc.username))!;
}
