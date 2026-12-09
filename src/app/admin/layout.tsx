import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getPendingReviewCount } from "@/lib/admin/review";

export const metadata: Metadata = {
  title: {
    default: "Administração — Rodada na Tela",
    template: "%s — Admin | Rodada na Tela",
  },
  robots: {
    index: false,
    follow: false,
  },
};

function UnauthenticatedShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F9FAFB]">
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F3D2E] font-display text-lg font-extrabold tracking-tight text-white"
            >
              R
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-[#111827]">
              Rodada na Tela
            </span>
            <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#065F46]">
              Admin
            </span>
          </div>

          <Link
            href="/"
            className="rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] transition hover:border-[#0F3D2E] hover:text-[#0F3D2E]"
          >
            Ver site
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}

async function AdminAuthGate({ children }: { children: ReactNode }) {
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    return (
      <UnauthenticatedShell>
        <AdminLoginForm />
      </UnauthenticatedShell>
    );
  }

  const pendingReviewCount = await getPendingReviewCount(admin.supabase);

  return (
    <AdminShell adminEmail={admin.email} pendingReviewCount={pendingReviewCount}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F9FAFB] text-sm text-[#4B5563]">
          Verificando sessão administrativa...
        </div>
      }
    >
      <AdminAuthGate>{children}</AdminAuthGate>
    </Suspense>
  );
}
