"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Visão Geral", exact: true },
  { href: "/admin/revisao", label: "Revisão", exact: false },
  { href: "/admin/partidas", label: "Partidas", exact: false },
  { href: "/admin/competicoes", label: "Competições", exact: false },
  { href: "/admin/sincronizacao", label: "Sincronização", exact: false },
  { href: "/admin/instagram", label: "Instagram", exact: false },
] as const;

export function AdminShell({
  adminEmail,
  pendingReviewCount,
  children,
}: {
  adminEmail: string;
  pendingReviewCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F9FAFB]">
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-2.5">
              <Link href="/admin" className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F3D2E] font-display text-lg font-extrabold tracking-tight text-white"
                >
                  R
                </span>
                <span className="font-display text-xl font-extrabold tracking-tight text-[#111827]">
                  Rodada na Tela
                </span>
              </Link>
              <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#065F46]">
                Admin
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="hidden text-[#4B5563] sm:inline">
                {adminEmail}
              </span>
              <Link
                href="/"
                className="rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 font-semibold text-[#374151] transition hover:border-[#0F3D2E] hover:text-[#0F3D2E]"
              >
                Ver site
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 font-semibold text-[#374151] transition hover:border-[#9CA3AF] disabled:opacity-50"
              >
                {loggingOut ? "Saindo..." : "Sair"}
              </button>
            </div>
          </div>

          <nav
            aria-label="Navegação administrativa"
            className="-mb-px flex items-center gap-6 overflow-x-auto"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const isReview = item.href === "/admin/revisao";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-medium transition ${
                    isActive
                      ? "border-[#0F3D2E] font-semibold text-[#0F3D2E]"
                      : "border-transparent text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  <span>{item.label}</span>
                  {isReview && pendingReviewCount > 0 && (
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E] tabular-nums">
                      {pendingReviewCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-[#E4E7EC] bg-white py-4 text-xs text-[#6B7280]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          <span>Área Administrativa — Rodada na Tela</span>
          <span>Horários exibidos em Brasília (BRT)</span>
        </div>
      </footer>
    </div>
  );
}
