import Link from "next/link";
import type { ReactNode } from "react";
import { CHANNELS } from "@/lib/domain/channels";

const NAV_LINKS = [
  { href: "/", label: "Hoje" },
  { href: "/jogos-de-amanha", label: "Amanhã" },
  { href: "/jogos-do-fim-de-semana", label: "Fim de semana" },
  { href: "/jogos-no-youtube", label: "YouTube" },
  { href: "/jogos-na-disney-plus", label: "Disney+" },
] as const;

const TOP_COMPETITION_LINKS = [
  { href: "/competicoes/brasileirao-serie-a", label: "Brasileirão Série A" },
  { href: "/competicoes/copa-do-brasil", label: "Copa do Brasil" },
  { href: "/competicoes/libertadores", label: "Libertadores" },
  { href: "/competicoes/uefa-champions-league", label: "Champions League" },
  { href: "/competicoes/premier-league", label: "Premier League" },
  { href: "/competicoes/campeonato-paulista", label: "Paulistão" },
] as const;

export function SiteShell({
  activePath,
  masthead,
  children,
}: {
  activePath?: string;
  masthead?: ReactNode;
  children: ReactNode;
}) {
  const isMarathon = activePath === "/minha-maratona";

  return (
    <>
      <header className="sticky top-0 z-30 bg-pitch pt-[env(safe-area-inset-top)] text-on-pitch">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <Link
              href="/"
              className="group inline-flex shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 32 32"
                className="h-8 w-8 shrink-0"
              >
                <rect
                  x="1"
                  y="1"
                  width="30"
                  height="30"
                  rx="7"
                  fill="#052018"
                  stroke="#EAB308"
                  strokeWidth="1.5"
                />
                <line
                  x1="16"
                  y1="5"
                  x2="16"
                  y2="27"
                  stroke="#EAB308"
                  strokeWidth="1.2"
                  strokeOpacity="0.45"
                />
                <circle
                  cx="16"
                  cy="16"
                  r="4.5"
                  fill="none"
                  stroke="#EAB308"
                  strokeWidth="1.5"
                />
                <path
                  d="M14.5 13.4L19.4 16L14.5 18.6V13.4Z"
                  fill="#F7FAF9"
                />
              </svg>
              <span className="font-display text-[26px] font-extrabold leading-none tracking-[-0.02em] text-on-pitch">
                Rodada na Tela
              </span>
            </Link>

            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-6 md:flex"
            >
              {NAV_LINKS.map((item) => {
                const isActive = activePath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative py-1 text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? "text-on-pitch after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:bg-gold"
                        : "text-on-pitch-muted hover:text-on-pitch"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <Link
              href="/minha-maratona"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition-[color,background-color,transform] duration-100 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:gap-2 sm:px-3.5 ${
                isMarathon
                  ? "bg-gold text-ink"
                  : "bg-white/12 text-on-pitch hover:bg-white/20"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="h-4 w-4 shrink-0 fill-none stroke-current"
                strokeWidth="1.7"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.5 3.5h9v10L8 10.75 3.5 13.5v-10Z"
                />
              </svg>
              <span className="sm:hidden">Maratona</span>
              <span className="hidden sm:inline">Minha Maratona</span>
            </Link>
          </div>

          <nav
            aria-label="Navegação principal móvel"
            className="flex items-center gap-5 overflow-x-auto overscroll-x-contain border-t border-white/10 px-4 py-2.5 md:hidden"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 text-sm font-medium transition-colors duration-100 active:opacity-75 ${
                    isActive
                      ? "font-semibold text-gold"
                      : "text-on-pitch-muted hover:text-on-pitch"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
        </nav>
      </header>

      {masthead && (
        <div className="border-b border-hairline bg-surface text-ink">
          <div className="mx-auto max-w-6xl px-4 pt-5 pb-6 sm:px-6 sm:pt-7 sm:pb-8">
            {masthead}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="mt-12 border-t border-hairline bg-surface py-10 text-sm text-muted">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,1fr))]">
          <div className="space-y-2">
            <p className="font-display text-xl font-bold tracking-tight text-ink">
              Rodada na Tela
            </p>
            <p className="max-w-sm text-sm text-muted">
              Agenda brasileira de futebol em horário de Brasília com
              transmissões oficiais no Brasil.
            </p>
          </div>

          <nav aria-label="Jogos por canal" className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-ink uppercase">
              Onde assistir por canal
            </p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {CHANNELS.map((channel) => (
                <li key={channel.id}>
                  <Link
                    href={channel.path}
                    className="text-muted transition-colors duration-150 hover:text-pitch"
                  >
                    {channel.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Principais competições" className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-ink uppercase">
              Competições
            </p>
            <ul className="space-y-1.5">
              {TOP_COMPETITION_LINKS.map((comp) => (
                <li key={comp.href}>
                  <Link
                    href={comp.href}
                    className="text-muted transition-colors duration-150 hover:text-pitch"
                  >
                    {comp.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Atalhos da agenda" className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-ink uppercase">
              Agenda
            </p>
            <ul className="space-y-1.5">
              <li>
                <Link
                  href="/"
                  className="text-muted transition-colors duration-150 hover:text-pitch"
                >
                  Jogos de hoje
                </Link>
              </li>
              <li>
                <Link
                  href="/jogos-de-amanha"
                  className="text-muted transition-colors duration-150 hover:text-pitch"
                >
                  Jogos de amanhã
                </Link>
              </li>
              <li>
                <Link
                  href="/jogos-do-fim-de-semana"
                  className="text-muted transition-colors duration-150 hover:text-pitch"
                >
                  Jogos do fim de semana
                </Link>
              </li>
              <li>
                <Link
                  href="/minha-maratona"
                  className="font-semibold text-pitch transition-colors duration-150 hover:text-pitch-hover"
                >
                  Minha Maratona
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mx-auto mt-8 flex max-w-6xl flex-col gap-3 border-t border-hairline px-4 pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © 2026 Rodada na Tela — Guia informativo de programação esportiva no
            Brasil.
          </p>
          <nav
            aria-label="Links institucionais"
            className="flex flex-wrap items-center gap-4"
          >
            <Link
              href="/sobre"
              className="transition-colors duration-150 hover:text-pitch"
            >
              Sobre
            </Link>
            <Link
              href="/contato"
              className="transition-colors duration-150 hover:text-pitch"
            >
              Contato
            </Link>
            <Link
              href="/politica-de-privacidade"
              className="transition-colors duration-150 hover:text-pitch"
            >
              Política de Privacidade
            </Link>
            <Link
              href="/termos-de-uso"
              className="transition-colors duration-150 hover:text-pitch"
            >
              Termos de Uso
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
