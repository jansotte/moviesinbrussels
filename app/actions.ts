"use server";
import { revalidatePath } from "next/cache";
import { config } from "@/config";
import { refreshIfOlderThan } from "@/refresh";

/** Only with "pnpm dev": the website relies on the daily collection. */
export async function refresh(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development") return false;
  const collected = await refreshIfOlderThan(config.refreshCooldownMinutes);
  revalidatePath("/", "layout");
  return collected;
}
