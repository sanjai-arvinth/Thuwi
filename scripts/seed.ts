import "dotenv/config";
import { findAccount } from "@/server/accounts";
import { isEmpty, seed } from "@/server/seed";
import { asUser } from "@/server/session";

/** npm run db:seed -- <username> [--force] — fill an account with demo data. */
(async () => {
  const username = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const acc = username ? await findAccount(username) : null;
  if (!acc) {
    console.error("Usage: npm run db:seed -- <username>   (sign up in the app first)");
    process.exit(1);
  }
  await asUser(acc, async () => {
    if (!(await isEmpty()) && !process.argv.includes("--force")) {
      console.log(`${acc.username} already has data, so skipping (use Settings → Start fresh first).`);
      return;
    }
    await seed();
    console.log(`✓ seeded demo data for ${acc.username}`);
  });
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
