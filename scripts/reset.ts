import "dotenv/config";
import fs from "node:fs";
import { userDbFile } from "@/db";
import { findAccount } from "@/server/accounts";
import { seed } from "@/server/seed";
import { asUser } from "@/server/session";

/** npm run db:reset -- <username> — delete that account's data and refill it with demo data. Stop the app first. */
(async () => {
  const username = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const acc = username ? await findAccount(username) : null;
  if (!acc) {
    console.error("Usage: npm run db:reset -- <username>");
    process.exit(1);
  }
  const file = userDbFile(acc.id);
  for (const f of [file, `${file}-wal`, `${file}-shm`]) if (fs.existsSync(f)) fs.rmSync(f);
  await asUser(acc, () => seed());
  console.log(`✓ ${acc.username}: fresh database with demo data`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
