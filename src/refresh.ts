import { desc, eq } from "drizzle-orm";
import { collect } from "./collect";
import { getDb } from "./db/client";
import { collectionRun } from "./db/schema";

/** On globalThis because Next.js bundles the scheduler and the refresh button separately. */
const shared = globalThis as { collecting?: Promise<unknown> };

/** Collects every cinema, unless the last successful collection is recent enough. Returns whether it did. */
export async function refreshIfOlderThan(minutes: number): Promise<boolean> {
  const db = await getDb();
  const [last] = await db.select().from(collectionRun).where(eq(collectionRun.status, "ok")).orderBy(desc(collectionRun.id)).limit(1);
  if (!shared.collecting && last && Date.now() - Date.parse(last.finishedAt) < minutes * 60_000) return false;
  shared.collecting ??= collect(db, { log: console.log }).finally(() => delete shared.collecting);
  await shared.collecting;
  return true;
}
