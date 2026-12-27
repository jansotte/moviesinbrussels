import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { config } from "../config";
import * as schema from "./schema";

export async function openDb(url = config.databaseUrl) {
  if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });
  const client = createClient({ url, authToken: config.databaseAuthToken });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

export type Db = Awaited<ReturnType<typeof openDb>>;

const shared = globalThis as unknown as { moviesDb?: Promise<Db> };
/** One connection per process, also across development reloads. */
export const getDb = () => (shared.moviesDb ??= openDb());
