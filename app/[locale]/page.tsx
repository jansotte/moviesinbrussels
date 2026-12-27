import { getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { loadProgramme } from "@/queries";
import type { Locale } from "@/routing";
import { toView } from "@/view";

export const dynamic = "force-dynamic";

export default async function Page({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const t = await getTranslations();
  const view = toView(await loadProgramme(await getDb()), locale as Locale);
  const day = view.days[0];
  return (
    <main className="p-4">
      <h1 className="text-2xl">{t("title")} - {day}</h1>
      {view.cinemas.map((c) => {
        const state = c.days[day].status;
        return (
          <section key={c.id} className="mt-4">
            <h2 className="font-bold">{c.name}</h2>
            {state !== "screenings" && <p>{t(`status.${state}`)}</p>}
            {view.showings.filter((s) => s.cinemaId === c.id && s.day === day).map((s) => (
              <p key={s.id}>{s.startsAt.slice(11, 16)}Z {s.filmIds.map((id) => view.films[id].title).join(" + ")} ({s.audio}, {s.room})</p>
            ))}
          </section>
        );
      })}
    </main>
  );
}
