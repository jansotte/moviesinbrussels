import { App } from "@/components/app";
import { getDb } from "@/db/client";
import { loadProgramme } from "@/queries";
import type { Locale } from "@/routing";
import { toView } from "@/view";

export const dynamic = "force-dynamic";

export default async function Page({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const now = new Date();
  return <App view={toView(await loadProgramme(await getDb(), now), locale as Locale)} loadedAt={now.getTime()} />;
}
