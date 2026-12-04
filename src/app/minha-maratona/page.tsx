import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { MarathonBoard } from "@/components/MarathonBoard";
import { SiteShell } from "@/components/SiteShell";
import { getUpcomingSchedule } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Minha Maratona de Futebol — Meu Sábado e Meu Domingo",
  description:
    "Organize sua sequência de partidas marcadas em horário de Brasília, veja intervalos livres e encaixe novas partidas.",
  robots: {
    index: false,
    follow: false,
  },
};

async function getCachedUpcoming() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  return {
    matches: await getUpcomingSchedule(7, now),
    generatedAtIso: now.toISOString(),
  };
}

export default async function MinhaMaratonaPage() {
  const data = await getCachedUpcoming();

  return (
    <SiteShell activePath="/minha-maratona">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Minha Maratona
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Sua sequência cronológica de partidas marcadas, com intervalos entre
          partidas e modos Meu sábado / Meu domingo.
        </p>
      </div>

      <MarathonBoard
        upcomingMatches={data.matches}
        generatedAtIso={data.generatedAtIso}
      />
    </SiteShell>
  );
}
