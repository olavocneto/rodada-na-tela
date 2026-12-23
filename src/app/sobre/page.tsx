import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/SiteShell";
import { buildBreadcrumbJsonLd } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicMetadata({
  title: { absolute: "Sobre o Rodada na Tela" },
  description:
    "Conheça o Rodada na Tela: como organizamos a agenda brasileira de futebol em horário de Brasília e verificamos as transmissões oficiais.",
  canonicalPath: "/sobre",
});

export default function AboutPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Sobre", path: "/sobre" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/sobre"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
            Sobre o Rodada na Tela
          </h1>
          <p className="max-w-2xl text-base text-muted">
            Um guia direto ao ponto para descobrir onde assistir futebol ao vivo
            no Brasil, sem cadastro e em horário de Brasília.
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <article className="mx-auto max-w-3xl space-y-8 rounded-lg border border-hairline bg-surface p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Qual problema resolvemos
          </h2>
          <p className="text-muted">
            Hoje os direitos de transmissão do futebol no Brasil estão
            distribuídos entre TV aberta, canais por assinatura, pay-per-view,
            YouTube oficial e plataformas de streaming. O{" "}
            <strong className="text-ink">Rodada na Tela</strong> reúne essa
            programação em uma única agenda cronológica para que o torcedor
            encontre rapidamente qual partida vai passar, em qual plataforma e
            se a transmissão é gratuita ou exige assinatura.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Como consultar a programação
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-muted">
            <li>
              <strong className="text-ink">Agenda por dia e fim de semana:</strong>{" "}
              navegue entre{" "}
              <Link href="/" className="text-pitch hover:underline">
                Jogos de Hoje
              </Link>
              ,{" "}
              <Link
                href="/jogos-de-amanha"
                className="text-pitch hover:underline"
              >
                Jogos de Amanhã
              </Link>{" "}
              e{" "}
              <Link
                href="/jogos-do-fim-de-semana"
                className="text-pitch hover:underline"
              >
                Jogos do Fim de Semana
              </Link>
              .
            </li>
            <li>
              <strong className="text-ink">Filtros rápidos:</strong> filtre por
              clube, competição, plataforma gratuita (YouTube e TV aberta) ou
              partidas disponíveis agora.
            </li>
            <li>
              <strong className="text-ink">Minha Maratona:</strong> marque os
              confrontos de interesse para montar sua sequência do dia e
              visualizar intervalos ou choques de horário em{" "}
              <Link
                href="/minha-maratona"
                className="text-pitch hover:underline"
              >
                Minha Maratona
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Como obtemos e verificamos as informações
          </h2>
          <p className="text-muted">
            Os dados de partidas, datas, horários e competições são
            sincronizados periodicamente com provedores de dados esportivos e
            convertidos para o fuso horário de Brasília (America/Sao_Paulo).
            As informações de transmissão para o território brasileiro passam
            por regras de competição, verificação em fontes oficiais e revisão
            editorial quando necessário.
          </p>
          <p className="text-muted">
            Quando uma transmissão ainda não tem confirmação oficial para o
            Brasil, exibimos explicitamente o estado{" "}
            <strong className="text-ink">Transmissão não confirmada</strong> em
            vez de assumir ou inventar um canal.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            Limitações do serviço e compromisso de atualização
          </h2>
          <p className="text-muted">
            O Rodada na Tela atua exclusivamente como serviço informativo de
            consulta à programação. Não realizamos transmissões próprias nem
            controlamos a grade das emissoras e plataformas de streaming, que
            podem alterar horários, canais ou disponibilidade regional sem aviso
            prévio.
          </p>
          <p className="text-muted">
            Em cada agenda exibimos o horário da última atualização dos dados.
            Se você identificar qualquer divergência de horário, adiamento ou
            canal, avise nossa equipe pela página{" "}
            <Link
              href="/contato"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              Contato
            </Link>
            .
          </p>
        </section>
      </article>
    </SiteShell>
  );
}
