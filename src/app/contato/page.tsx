import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/ContactForm";
import { SiteShell } from "@/components/SiteShell";
import { buildBreadcrumbJsonLd } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicMetadata({
  title: "Entre em Contato",
  description:
    "Fale com a equipe do Rodada na Tela para enviar dúvidas, sugerir melhorias ou informar correções em horários e canais de transmissão.",
  canonicalPath: "/contato",
});

export default function ContactPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Contato", path: "/contato" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/contato"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
            Entre em Contato
          </h1>
          <p className="max-w-2xl text-base text-muted">
            Canal aberto para dúvidas, correções na programação de partidas e
            sugestões de melhoria no Rodada na Tela.
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ContactForm />

        <aside className="space-y-5 rounded-lg border border-hairline bg-surface p-6 text-sm text-muted">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-ink">
              Canal direto
            </h2>
            <p>
              Você também pode escrever diretamente para{" "}
              <a
                href="mailto:contato@rodadanatela.com.br"
                className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
              >
                contato@rodadanatela.com.br
              </a>
              .
            </p>
          </div>

          <div className="space-y-2 border-t border-hairline pt-4">
            <h3 className="font-display text-lg font-bold text-ink">
              Quando nos procurar
            </h3>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                <strong className="text-ink">Correções:</strong> horário
                alterado, partida adiada ou canal oficial atualizado.
              </li>
              <li>
                <strong className="text-ink">Dúvidas:</strong> funcionamento da
                Minha Maratona, filtros ou lembretes.
              </li>
              <li>
                <strong className="text-ink">Sugestões:</strong> novas
                competições ou melhorias na navegação.
              </li>
            </ul>
          </div>

          <div className="border-t border-hairline pt-4 text-xs">
            Consulte também nossa{" "}
            <Link
              href="/politica-de-privacidade"
              className="font-semibold text-pitch hover:underline"
            >
              Política de Privacidade
            </Link>{" "}
            e os{" "}
            <Link
              href="/termos-de-uso"
              className="font-semibold text-pitch hover:underline"
            >
              Termos de Uso
            </Link>
            .
          </div>
        </aside>
      </div>
    </SiteShell>
  );
}
