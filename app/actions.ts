"use server";
import { revalidatePath } from "next/cache";
import { config } from "@/config";
import { refreshIfOlderThan } from "@/refresh";

export async function refresh(): Promise<boolean> {
  const collected = await refreshIfOlderThan(config.refreshCooldownMinutes);
  revalidatePath("/", "layout");
  return collected;
}
