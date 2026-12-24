import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { currentScope, db } from "@/db";

export const migrationsFolder = () => path.resolve(process.cwd(), "drizzle");

const g = globalThis as unknown as { __thuwiMigrated?: Map<number, Promise<void>> };
const done = (g.__thuwiMigrated ??= new Map());

/** Bring the signed-in user's database up to the current schema (once per process). */
export function migrateCurrentUser() {
  const { userId } = currentScope();
  let p = done.get(userId);
  if (!p) {
    p = migrate(db, { migrationsFolder: migrationsFolder() }).catch((e) => {
      done.delete(userId);
      throw e;
    });
    done.set(userId, p);
  }
  return p;
}

/** Forget that a user is migrated (their file was replaced by a restore). */
export function forgetMigrated(userId: number) {
  done.delete(userId);
}
