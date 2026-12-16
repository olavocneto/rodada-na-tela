import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/SiteShell";
import { buildBreadcrumbJsonLd } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

const LAST_UPDATED_LABEL = "16 de dezembro de 2026";

export const metadata: Metadata = buildPublicMetadata({
  title: "Política de Privacidade",
  description:
    "Saiba como o Rodada na Tela trata dados de navegação, cookies essenciais, notificações push, Google AdSense e seus direitos previstos na LGPD.",
  canonicalPath: "/politica-de-privacidade",
});

export default function PrivacyPolicyPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Política de Privacidade", path: "/politica-de-privacidade" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/politica-de-privacidade"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
            Política de Privacidade
          </h1>
          <p className="max-w-2xl text-base text-muted">
            Transparência sobre cookies, ferramentas de medição, publicidade e
            tratamento de dados no Rodada na Tela. Última atualização:{" "}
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

      <article className="mx-auto max-w-3xl space-y-8 rounded-lg border border-hairline bg-surface p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            1. Responsável pelo site e canal de privacidade
          </h2>
          <p className="text-muted">
            O <strong className="text-ink">Rodada na Tela</strong> (acessível em{" "}
            <span className="font-medium text-ink">
              www.rodadanatela.com.br
            </span>
            ) é um serviço informativo brasileiro voltado à consulta da
            programação de partidas de futebol e respectivos canais oficiais de
            transmissão no Brasil. Para dúvidas, solicitações relacionadas à
            privacidade ou exercício de direitos previstos na Lei Geral de
            Proteção de Dados (LGPD — Lei nº 13.709/2018), utilize o canal{" "}
            <Link
              href="/contato"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              Entre em Contato
            </Link>{" "}
            ou o e-mail{" "}
            <a
              href="mailto:contato@rodadanatela.com.br"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              contato@rodadanatela.com.br
            </a>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            2. Informações coletadas e finalidade
          </h2>
          <p className="text-muted">
            O Rodada na Tela não exige cadastro, login, senha, nome ou CPF para
            que você consulte a programação ou organize sua maratona. Durante a
            navegação, tratamos apenas os dados estritamente necessários para o
            funcionamento do serviço:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-muted">
            <li>
              <strong className="text-ink">Identificador anônimo de dispositivo:</strong>{" "}
              armazenado por meio de cookie funcional próprio exclusivamente
              para salvar suas marcações na seção Minha Maratona e associar
              lembretes de partidas sem necessidade de conta.
            </li>
            <li>
              <strong className="text-ink">Assinatura de notificações do navegador (opcional):</strong>{" "}
              caso você autorize expressamente os lembretes no navegador,
              registramos a inscrição técnica de notificação fornecida pelo seu
              navegador exclusivamente para enviar alertas antes do início das
              partidas marcadas. Você pode revogar essa permissão a qualquer
              momento nas configurações do navegador.
            </li>
            <li>
              <strong className="text-ink">Mensagens enviadas pelo formulário de contato:</strong>{" "}
              quando você nos envia uma mensagem em{" "}
              <Link href="/contato" className="text-pitch hover:underline">
                /contato
              </Link>
              , tratamos nome, endereço de e-mail, assunto e conteúdo da mensagem
              exclusivamente para responder à sua solicitação.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            3. Utilização de cookies
          </h2>
          <p className="text-muted">
            Cookies são pequenos arquivos de texto armazenados no seu navegador.
            Utilizamos cookies próprios essenciais para manter sua lista de
            partidas marcadas e para controle de acesso em áreas restritas de
            curadoria editorial. Também podem ser utilizados cookies de
            terceiros para medição de audiência e exibição de publicidade,
            conforme descrito abaixo.
          </p>
          <p className="text-muted">
            Você pode configurar seu navegador para bloquear ou apagar cookies a
            qualquer momento; nesse caso, recursos como a persistência da sua
            maratona entre visitas podem deixar de funcionar normalmente.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            4. Ferramentas de analytics e medição
          </h2>
          <p className="text-muted">
            Utilizamos ferramentas de medição de audiência e registros agregados
            de interação (como uso de filtros, visualização de páginas de
            partidas e abertura da maratona) para compreender o desempenho do
            site, corrigir falhas e melhorar a navegação. Essas medições são
            tratadas de forma agregada para fins estatísticos e operacionais.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            5. Publicidade e Google AdSense
          </h2>
          <p className="text-muted">
            O Rodada na Tela pode exibir anúncios fornecidos pelo{" "}
            <strong className="text-ink">Google AdSense</strong> e por
            parceiros de publicidade certificados. Fornecedores terceiros,
            incluindo o Google, utilizam cookies para veicular anúncios com base
            nas visitas anteriores dos usuários a este ou a outros sites.
          </p>
          <p className="text-muted">
            O uso de cookies de publicidade permite que o Google e seus
            parceiros exibam anúncios personalizados de acordo com a navegação
            do visitante. Você pode desativar a publicidade personalizada a
            qualquer momento acessando as{" "}
            <a
              href="https://adssettings.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              Configurações de Anúncios do Google
            </a>{" "}
            (https://adssettings.google.com/).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            6. Compartilhamento de dados com terceiros
          </h2>
          <p className="text-muted">
            Não vendemos dados pessoais. Informações técnicas estritamente
            necessárias à operação podem trafegar por provedores de
            infraestrutura de hospedagem e armazenamento, serviços de entrega de
            notificações do navegador e provedores de medição e publicidade
            descritos nesta política.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            7. Direitos dos titulares (LGPD) e exclusão de dados
          </h2>
          <p className="text-muted">
            Nos termos da LGPD, você tem direito a confirmar a existência de
            tratamento, acessar dados eventualmente vinculados ao seu contato,
            solicitar correção de informações incompletas ou inexatas, revogar
            consentimentos (como notificações push) e solicitar a eliminação de
            dados tratados com base em consentimento ou enviados via formulário
            de contato.
          </p>
          <p className="text-muted">
            Para exercer qualquer um desses direitos, envie sua solicitação pela
            página{" "}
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

        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-ink">
            8. Atualizações desta Política de Privacidade
          </h2>
          <p className="text-muted">
            Esta política pode ser atualizada para refletir melhorias no
            serviço, mudanças regulatórias ou inclusão de novos recursos. A data
            da última revisão permanecerá sempre visível no topo desta página.
          </p>
        </section>
      </article>
    </SiteShell>
  );
}
