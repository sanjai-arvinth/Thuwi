import "dotenv/config";
import { listAccounts } from "@/server/accounts";
import { asUser } from "@/server/session";

/** Bring every account's database up to the current schema (the app also does this on first use). */
(async () => {
  const accounts = await listAccounts();
  for (const a of accounts) await asUser(a, async () => console.log(`✓ ${a.username}`));
  console.log(`✓ migrations applied to ${accounts.length} account(s)`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
