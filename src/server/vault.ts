import os from "node:os";
import zlib from "node:zlib";
import { currentScope } from "@/db";
import { getAccount, updateAccount, type Account } from "./accounts";
import { asUser, markDirty, takeDirty } from "./session";
import { createBackup, restoreBackup, snapshotCurrentUser } from "./backup";
import { deleteObject, getObject, putObject, s3FromEnv } from "./s3";

/**
 * Cloud vault: each account's data in your own S3-compatible bucket (Cloudflare R2,
 * Backblaze B2, …), so you can sign in on another device and carry on.
 *
 *   <prefix>users/<username>/account.json   username + scrypt password hash + what's in latest
 *   <prefix>users/<username>/latest.db.gz   newest snapshot of that account's database
 *   <prefix>users/<username>/backups/…      the account's backup history (rotated with the local one)
 *
 * Sync is snapshot-based: changes are pushed a minute or two after you make them, and a device
 * pulls the newest snapshot when you sign in (or click "Sync now"). If two devices both changed
 * things, the newer push wins, and the other side's version is kept as a backup, never dropped.
 */

export interface CloudAccount {
  v: 1;
  username: string;
  passwordHash: string;
  createdAt: number;
  updatedAt: number;
  sha: string | null;
  sizeGz: number;
  device: string;
}

export const cloudConfig = s3FromEnv;
export const cloudEnabled = () => !!s3FromEnv();

const keyOf = (username: string, name: string) => `users/${username}/${name}`;
const device = () => process.env.THUWI_DEVICE_NAME || os.hostname();

export function syncIntervalMin() {
  const n = Number(process.env.SYNC_INTERVAL_MINUTES ?? 2);
  return Number.isFinite(n) && n >= 0 ? n : 2;
}

export async function getCloudAccount(username: string): Promise<CloudAccount | null> {
  const cfg = s3FromEnv();
  if (!cfg) return null;
  const buf = await getObject(cfg, keyOf(username, "account.json"));
  if (!buf) return null;
  const j = JSON.parse(buf.toString("utf8")) as CloudAccount;
  return j && j.v === 1 && j.passwordHash ? j : null;
}

async function writeCloudAccount(acc: Account, patch: Partial<CloudAccount> = {}) {
  const cfg = s3FromEnv();
  if (!cfg) return;
  const prev = await getCloudAccount(acc.username);
  const next: CloudAccount = {
    v: 1,
    username: acc.username,
    passwordHash: acc.passwordHash,
    createdAt: prev?.createdAt ?? acc.createdAt,
    updatedAt: prev?.updatedAt ?? Date.now(),
    sha: prev?.sha ?? null,
    sizeGz: prev?.sizeGz ?? 0,
    device: prev?.device ?? device(),
    ...patch,
  };
  await putObject(cfg, keyOf(acc.username, "account.json"), Buffer.from(JSON.stringify(next, null, 2)), "application/json");
  return next;
}

/** Publish the account itself (after sign-up or a password change). */
export async function pushAccountRecord(accountId: number, override: { passwordHash?: string } = {}) {
  const acc = await getAccount(accountId);
  if (acc && cloudEnabled()) await writeCloudAccount({ ...acc, ...override });
}

/** Copy one local backup file into the account's cloud history. */
export async function uploadHistory(file: string, gz: Buffer) {
  const cfg = s3FromEnv();
  if (!cfg) return;
  await putObject(cfg, keyOf(currentScope().username, `backups/${file}`), gz);
}

export async function deleteHistory(file: string) {
  const cfg = s3FromEnv();
  if (!cfg) return;
  await deleteObject(cfg, keyOf(currentScope().username, `backups/${file}`)).catch(() => {});
}

export type PushResult = "pushed" | "unchanged" | "off";

/**
 * Upload the signed-in user's current data as latest.db.gz. If another device pushed since
 * we last synced, its version is saved here as a "cloud-conflict" backup first.
 */
export async function pushCurrentUser(opts: { force?: boolean; snapshot?: { gz: Buffer; sha: string } } = {}): Promise<PushResult> {
  const cfg = s3FromEnv();
  if (!cfg) return "off";
  const { userId } = currentScope();
  const acc = (await getAccount(userId))!;
  try {
    let snap = opts.snapshot;
    if (!snap) {
      const s = await snapshotCurrentUser();
      snap = { gz: zlib.gzipSync(s.raw, { level: 9 }), sha: s.sha };
    }
    if (!opts.force && snap.sha === acc.cloudSha) return "unchanged";

    const remote = await getCloudAccount(acc.username);
    if (remote?.sha && remote.sha !== acc.cloudSha && remote.sha !== snap.sha) {
      const theirs = await getObject(cfg, keyOf(acc.username, "latest.db.gz"));
      if (theirs) await createBackup("cloud-conflict", { data: theirs });
    }
    await putObject(cfg, keyOf(acc.username, "latest.db.gz"), snap.gz);
    await writeCloudAccount(acc, { updatedAt: Date.now(), sha: snap.sha, sizeGz: snap.gz.length, device: device() });
    await updateAccount(userId, { cloudSha: snap.sha, cloudSyncedAt: Date.now(), cloudError: null });
    return "pushed";
  } catch (e) {
    await updateAccount(userId, { cloudError: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

export type PullResult = "pulled" | "up-to-date" | "none" | "off";

/**
 * Replace the signed-in user's data with the cloud copy when the cloud has something this
 * device hasn't seen (or always, with force). Your current data is backed up first.
 */
export async function pullCurrentUser(opts: { force?: boolean; fresh?: boolean } = {}): Promise<PullResult> {
  const cfg = s3FromEnv();
  if (!cfg) return "off";
  const { userId, username } = currentScope();
  const acc = (await getAccount(userId))!;
  try {
    const remote = await getCloudAccount(username);
    if (!remote?.sha) return "none";
    if (!opts.force && remote.sha === acc.cloudSha) return "up-to-date";
    const gz = await getObject(cfg, keyOf(username, "latest.db.gz"));
    if (!gz) return "none";
    await restoreBackup(gz, { safetyBackup: opts.fresh ? false : "pre-sync" });
    await updateAccount(userId, { cloudSha: remote.sha, cloudSyncedAt: Date.now(), cloudError: null });
    return "pulled";
  } catch (e) {
    await updateAccount(userId, { cloudError: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** "Sync now": take the cloud copy if another device changed it, otherwise send ours. */
export async function syncCurrentUser(): Promise<PullResult | PushResult> {
  const pulled = await pullCurrentUser();
  if (pulled === "pulled") return pulled;
  return pushCurrentUser();
}

// ─── Background sync ───────────────────────────────────────────────────────

const g = globalThis as unknown as { __thuwiSyncTimer?: NodeJS.Timeout };

/** Every SYNC_INTERVAL_MINUTES, push the accounts that changed since the last tick. */
export function startSyncScheduler() {
  const min = syncIntervalMin();
  if (!cloudEnabled() || !min || g.__thuwiSyncTimer) return;
  let busy = false;
  g.__thuwiSyncTimer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (const id of takeDirty()) {
        const acc = await getAccount(id);
        if (!acc) continue;
        await asUser(acc, () => pushCurrentUser()).catch((e) => {
          markDirty(id); // try again next tick
          console.error(`[thuwi] cloud sync ${acc.username}:`, e instanceof Error ? e.message : e);
        });
      }
    } finally {
      busy = false;
    }
  }, min * 60_000);
  g.__thuwiSyncTimer.unref();
}
