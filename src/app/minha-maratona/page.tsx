import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { MarathonBoard } from "@/components/MarathonBoard";
import { SiteShell } from "@/components/SiteShell";
import { getUpcomingSchedule } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Minha Maratona de Futebol: Meu Sábado e Meu Domingo",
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
    <SiteShell
      activePath="/minha-maratona"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            Minha Maratona
          </h1>
          <p className="max-w-xl text-base text-muted">
            Sua sequência cronológica de partidas marcadas, com intervalos
            livres e imagem pronta para compartilhar nos Stories.
          </p>
        </div>
      }
    >
      <MarathonBoard
        upcomingMatches={data.matches}
        generatedAtIso={data.generatedAtIso}
      />
    </SiteShell>
  );
}
