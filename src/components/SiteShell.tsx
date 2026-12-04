import Link from "next/link";
import type { ReactNode } from "react";

const NAV_LINKS = [
  { href: "/", label: "Hoje" },
  { href: "/jogos-de-amanha", label: "Amanhã" },
  { href: "/jogos-do-fim-de-semana", label: "Fim de semana" },
  { href: "/jogos-no-youtube", label: "YouTube" },
  { href: "/jogos-na-disney-plus", label: "Disney+" },
] as const;

export function SiteShell({
  activePath,
  children,
}: {
  activePath?: string;
  children: ReactNode;
}) {
  const isMarathon = activePath === "/minha-maratona";

  return (
    <>
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-4 sm:px-6 md:flex-row md:items-end md:justify-between md:pt-5">
          <div className="flex items-center justify-between pb-1 md:pb-3.5">
            <Link href="/" className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F3D2E] font-display text-lg font-extrabold tracking-tight text-white"
              >
                R
              </span>
              <span className="font-display text-2xl font-extrabold tracking-tight text-[#111827]">
                Rodada na Tela
              </span>
            </Link>

            <Link
              href="/minha-maratona"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition md:hidden ${
                isMarathon
                  ? "bg-[#0F3D2E] text-white"
                  : "border border-[#D0D5DD] bg-[#F2F4F7] text-[#111827]"
              }`}
            >
              Minha Maratona
            </Link>
          </div>

          <div className="flex items-center justify-between gap-6">
            <nav
              aria-label="Navegação principal"
              className="flex items-center gap-5 overflow-x-auto"
            >
              {NAV_LINKS.map((item) => {
                const isActive = activePath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`shrink-0 border-b-2 pb-3 text-sm font-medium transition ${
                      isActive
                        ? "border-[#0F3D2E] font-semibold text-[#0F3D2E]"
                        : "border-transparent text-[#4B5563] hover:text-[#111827]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <Link
              href="/minha-maratona"
              className={`hidden shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition md:mb-2 md:inline-flex ${
                isMarathon
                  ? "bg-[#0F3D2E] text-white"
                  : "border border-[#D0D5DD] bg-[#F2F4F7] text-[#111827] hover:border-[#0F3D2E] hover:text-[#0F3D2E]"
              }`}
            >
              Minha Maratona
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-[#E4E7EC] bg-[#F9FAFB] py-6 text-xs text-[#4B5563]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
          <p>
            Rodada na Tela informa horários em Brasília e direciona apenas para
            transmissões oficiais no Brasil.
          </p>
          <p className="text-[#6B7280]">YouTube aberto e Disney+</p>
        </div>
      </footer>
    </>
  );
}
