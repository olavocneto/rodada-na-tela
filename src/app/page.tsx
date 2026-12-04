import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getTodaySchedule } from "@/lib/data/repository";
import { buildSportsEventJsonLd } from "@/lib/domain/schedule";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

async function getCachedTodaySchedule() {
  "use cache";
  cacheLife("minutes");
  return getTodaySchedule();
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedTodaySchedule();
  const title = `Jogos de Hoje (${schedule.dateLabelPtBr}) — Onde Assistir no YouTube e Disney+`;
  const description = `Confira ${schedule.matches.length} partidas de hoje em horário de Brasília, descubra onde assistir oficialmente no YouTube aberto (gratuito) ou Disney+ e monte sua maratona de futebol.`;

  return {
    title,
    description,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title,
      description,
      url: "/",
      type: "website",
      locale: "pt_BR",
      siteName: "Rodada na Tela",
    },
  };
}

export default async function HomePage() {
  const schedule = await getCachedTodaySchedule();
  const jsonLd = buildSportsEventJsonLd(schedule.matches, SITE_URL);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white">
              Rodada <span className="text-emerald-400">na Tela</span>
            </p>
            <p className="text-xs text-zinc-400">
              Agenda brasileira de futebol · Horário de Brasília
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            YouTube &amp; Disney+
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Jogos de Hoje
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Descubra qual partida assistir hoje, veja onde passa oficialmente e
            marque seus jogos para montar sua maratona.
          </p>
        </div>

        <TodayScheduleBoard
          matches={schedule.matches}
          dateLabelPtBr={schedule.dateLabelPtBr}
          generatedAtIso={schedule.generatedAtIso}
        />
      </main>

      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        Rodada na Tela não hospeda transmissões — apenas informa horários e
        direciona para canais oficiais.
      </footer>
    </>
  );
}
