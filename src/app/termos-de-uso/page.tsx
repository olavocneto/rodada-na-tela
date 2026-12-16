import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/SiteShell";
import { buildBreadcrumbJsonLd } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

const LAST_UPDATED_LABEL = "16 de dezembro de 2026";

export const metadata: Metadata = buildPublicMetadata({
  title: "Termos de Uso",
  description:
    "Leia os Termos de Uso do Rodada na Tela: regras de utilização do guia informativo de programação esportiva e limitações de responsabilidade.",
  canonicalPath: "/termos-de-uso",
});

export default function TermsOfUsePage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Termos de Uso", path: "/termos-de-uso" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/termos-de-uso"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
            Termos de Uso
          </h1>
          <p className="max-w-2xl text-base text-muted">
            Condições para utilização do serviço informativo Rodada na Tela.
            Última atualização:{" "}
            <strong className="font-semibold text-ink">
              {LAST_UPDATED_LABEL}
            </strong>
            .
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <article className="mx-auto max-w-3xl space-y-7 rounded-lg border border-hairline bg-surface p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            1. Apresentação e finalidade do serviço
          </h2>
          <p className="text-muted">
            O <strong className="text-ink">Rodada na Tela</strong> é um serviço
            informativo gratuito destinado à consulta de horários de partidas de
            futebol e indicação dos canais e plataformas oficiais que exibem os
            confrontos no Brasil.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            2. Condições de utilização
          </h2>
          <p className="text-muted">
            Ao acessar o site, você concorda em utilizá-lo apenas para fins
            lícitos e informativos, comprometendo-se a não realizar coleta
            automatizada abusiva, sobrecarga intencional de servidores ou
            tentativas de acesso não autorizado às áreas administrativas.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            3. Responsabilidade pela verificação da programação
          </h2>
          <p className="text-muted">
            Embora empreguemos esforços contínuos de sincronização e revisão
            para manter horários e canais atualizados, recomendamos que você
            confirme a exibição diretamente na grade ou aplicativo oficial da
            emissora ou plataforma detentora dos direitos antes do início da
            partida.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            4. Alterações de horários e transmissões
          </h2>
          <p className="text-muted">
            Datas, horários, locais e canais de transmissão são definidos pelas
            entidades organizadoras das competições e pelas emissoras
            detentoras dos direitos, podendo sofrer alterações, adiamentos ou
            cancelamentos de última hora fora do controle do Rodada na Tela.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            5. Links para plataformas externas
          </h2>
          <p className="text-muted">
            O Rodada na Tela pode exibir links diretos para páginas oficiais de
            canais, plataformas de streaming e parceiros de publicidade. Não
            controlamos, operamos nem nos responsabilizamos pelo conteúdo,
            disponibilidade, assinatura ou políticas de privacidade de serviços
            de terceiros. O site não hospeda nem retransmite sinais de vídeo
            protegidos por direitos autorais.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            6. Propriedade intelectual
          </h2>
          <p className="text-muted">
            O layout, textos editoriais, código e organização visual do Rodada
            na Tela são protegidos pela legislação aplicável. Nomes de clubes,
            competições, emissoras e plataformas mencionados pertencem aos seus
            respectivos titulares e são citados exclusivamente para fins
            informativos de identificação da programação.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            7. Disponibilidade e funcionamento do serviço
          </h2>
          <p className="text-muted">
            O serviço é oferecido &ldquo;como está&rdquo; e pode passar por
            manutenções programadas ou indisponibilidades temporárias
            decorrentes de falhas de infraestrutura ou de provedores externos de
            dados esportivos.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            8. Limitações de responsabilidade
          </h2>
          <p className="text-muted">
            Na extensão permitida pela legislação brasileira, o Rodada na Tela
            não se responsabiliza por prejuízos decorrentes de alterações de
            grade pelas emissoras, indisponibilidade de plataformas externas de
            transmissão ou decisões tomadas com base exclusiva nas informações
            publicadas no site.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            9. Modificações dos termos
          </h2>
          <p className="text-muted">
            Estes Termos de Uso podem ser atualizados a qualquer momento,
            passando a vigorar a partir de sua publicação nesta página com a
            respectiva data de atualização.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            10. Canal de contato
          </h2>
          <p className="text-muted">
            Dúvidas sobre estes Termos de Uso ou solicitações relacionadas ao
            site podem ser enviadas pela página{" "}
            <Link
              href="/contato"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              Contato
            </Link>{" "}
            ou pelo e-mail{" "}
            <a
              href="mailto:contato@rodadanatela.com.br"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              contato@rodadanatela.com.br
            </a>
            .
          </p>
        </section>
      </article>
    </SiteShell>
  );
}
