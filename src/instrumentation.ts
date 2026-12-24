/** Runs once when the Next.js server boots: prepare the session secret and accounts, start backups + cloud sync. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { authSecret } = await import("./lib/auth");
  authSecret(); // created on first boot (data/.auth-secret) unless AUTH_SECRET is set
  const { countAccounts } = await import("./server/accounts");
  const n = await countAccounts();
  console.log(`[thuwi] ${n} account${n === 1 ? "" : "s"}${n ? "" : " (open the app to create yours)"}`);

  const { startBackupScheduler } = await import("./server/backup");
  startBackupScheduler();
  const { startSyncScheduler } = await import("./server/vault");
  startSyncScheduler();
}
