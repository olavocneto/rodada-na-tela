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
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Minha Maratona
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Sua sequência cronológica de partidas marcadas, com intervalos entre
          partidas e modos Meu sábado e Meu domingo.
        </p>
      </div>

      <MarathonBoard
        upcomingMatches={data.matches}
        generatedAtIso={data.generatedAtIso}
      />
    </SiteShell>
  );
}
