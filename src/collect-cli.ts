import { collect } from "./collect";
import { openDb } from "./db/client";

const results = await collect(await openDb(), { log: console.log });
// Non-zero only if everything failed: one broken source is reported, not fatal.
process.exit(results.some((r) => r.ok) ? 0 : 1);
