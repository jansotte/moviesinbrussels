import { collect } from "./collect";
import { connectors } from "./connectors";
import { openDb } from "./db/client";

// "pnpm collect" reads every cinema, "pnpm collect nova palace" only those.
const wanted = process.argv.slice(2);
const chosen = connectors.filter((c) => wanted.length === 0 || wanted.includes(c.cinemaId));

const results = await collect(await openDb(), { connectors: chosen, retryAfter: [60_000, 180_000], log: console.log });
// Non-zero only if everything failed: one broken source is reported, not fatal.
process.exit(results.some((r) => r.ok) ? 0 : 1);
