/** Keeps the programme fresh while the server runs, checking every hour. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { refreshIfOlderThan } = await import("./src/refresh");
  const update = (minutes: number) => refreshIfOlderThan(minutes).catch(console.error);
  await update(Infinity); // Only the very first start has nothing to show and waits.
  void update(6 * 60);
  setInterval(update, 3_600_000, 6 * 60);
}
