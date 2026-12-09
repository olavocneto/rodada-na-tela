import type { Metadata } from "next";
import Link from "next/link";
import { LocalShortDate, LocalTime } from "@/components/LocalDateTime";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getPendingReviewCount } from "@/lib/admin/review";
import { getUpcomingSchedule } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Visão Geral",
};

export default async function AdminOverviewPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const [fixtures, pendingReview, compsRes, lastRunRes] = await Promise.all([
    getUpcomingSchedule(7, new Date(), { includeNoBrazilBroadcast: true }),
    getPendingReviewCount(admin.supabase),
    admin.supabase.from("competitions").select("id, is_active"),
    admin.supabase
      .from("sync_runs")
      .select("job_name, status, started_at, fixtures_upserted")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const totalFixtures = fixtures.length;
  const unconfirmedFixtures = fixtures.filter(
    (f) =>
      f.broadcasts.length === 0 ||
      f.broadcasts.every((b) => b.status === "unconfirmed")
  ).length;

  const competitions = compsRes.data ?? [];
  const activeCompetitions = competitions.filter((c) =>
    Boolean(c.is_active)
  ).length;

  const lastRun = lastRunRes.data as {
    job_name: string;
    status: string;
    started_at: string;
    fixtures_upserted: number;
  } | null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Visão Geral
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Resumo operacional da curadoria de transmissões e sincronizações.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/revisao"
          className={`group rounded-lg border p-5 transition ${
            pendingReview > 0
              ? "border-[#F59E0B] bg-[#FFFBEB] hover:border-[#D97706]"
              : "border-[#E4E7EC] bg-white hover:border-[#0F3D2E]"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
            Fila de revisão
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#111827] tabular-nums">
            {pendingReview}
          </p>
          <p className="mt-1 text-xs text-[#4B5563] group-hover:text-[#0F3D2E]">
            {pendingReview > 0
              ? "Divergências aguardando decisão →"
              : "Nenhuma divergência pendente →"}
          </p>
        </Link>

        <Link
          href="/admin/partidas"
          className="group rounded-lg border border-[#E4E7EC] bg-white p-5 transition hover:border-[#0F3D2E]"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
            Partidas (7 dias)
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#111827] tabular-nums">
            {totalFixtures}
          </p>
          <p className="mt-1 text-xs text-[#4B5563] group-hover:text-[#0F3D2E]">
            {unconfirmedFixtures} sem canal confirmado →
          </p>
        </Link>

        <Link
          href="/admin/competicoes"
          className="group rounded-lg border border-[#E4E7EC] bg-white p-5 transition hover:border-[#0F3D2E]"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
            Competições ativas
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#111827] tabular-nums">
            {activeCompetitions}
            <span className="text-lg font-semibold text-[#6B7280]">
              /{competitions.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#4B5563] group-hover:text-[#0F3D2E]">
            Gerenciar ligas exibidas →
          </p>
        </Link>

        <Link
          href="/admin/sincronizacao"
          className="group rounded-lg border border-[#E4E7EC] bg-white p-5 transition hover:border-[#0F3D2E]"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
            Última sincronização
          </p>
          {lastRun ? (
            <>
              <div className="mt-2 flex items-center gap-2">
                <span className="truncate text-sm font-bold text-[#111827]">
                  {lastRun.job_name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    lastRun.status === "failed"
                      ? "bg-red-50 text-red-700"
                      : lastRun.status === "succeeded"
                        ? "bg-[#ECFDF5] text-[#065F46]"
                        : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {lastRun.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#4B5563] group-hover:text-[#0F3D2E]">
                <LocalShortDate isoDate={lastRun.started_at} />{" "}
                <LocalTime isoDate={lastRun.started_at} /> · Abrir jobs →
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                Nenhuma execução
              </p>
              <p className="mt-1 text-xs text-[#4B5563] group-hover:text-[#0F3D2E]">
                Executar sincronização →
              </p>
            </>
          )}
        </Link>
      </div>
    </div>
  );
}
