import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { config } from "../config";
import * as schema from "./schema";

const connect = (url: string) => drizzle(createClient({ url, authToken: config.databaseAuthToken }), { schema });

/** Creates or updates the tables too. */
export async function openDb(url = config.databaseUrl) {
  if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });
  const db = connect(url);
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

export type Db = Awaited<ReturnType<typeof openDb>>;

const shared = globalThis as unknown as { moviesDb?: Promise<Db> };
/** One connection per process, also across development reloads. */
export const getDb = () => (shared.moviesDb ??= config.hosted ? Promise.resolve(connect(config.databaseUrl)) : openDb());
