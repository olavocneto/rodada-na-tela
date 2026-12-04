import Link from "next/link";
import type { ReactNode } from "react";

const NAV_LINKS = [
  { href: "/", label: "Hoje" },
  { href: "/jogos-de-amanha", label: "Amanhã" },
  { href: "/jogos-do-fim-de-semana", label: "Fim de semana" },
  { href: "/jogos-no-youtube", label: "YouTube" },
  { href: "/jogos-na-disney-plus", label: "Disney+" },
  { href: "/minha-maratona", label: "Minha Maratona" },
] as const;

export function SiteShell({
  activePath,
  children,
}: {
  activePath?: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between">
            <Link href="/" className="group block">
              <p className="text-lg font-extrabold tracking-tight text-white">
                Rodada <span className="text-emerald-400">na Tela</span>
              </p>
              <p className="text-xs text-zinc-400">
                Agenda brasileira de futebol · Horário de Brasília
              </p>
            </Link>
          </div>

          <nav
            aria-label="Navegação principal"
            className="flex flex-wrap items-center gap-1.5"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-emerald-500 text-zinc-950"
                      : "border border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        Rodada na Tela não hospeda transmissões — apenas informa horários e
        direciona para canais oficiais.
      </footer>
    </>
  );
}
