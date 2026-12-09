"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LocalShortDate, LocalTime } from "@/components/LocalDateTime";

export interface AdminSyncRunRow {
  id: string;
  jobName: string;
  status: string;
  requestsUsed: number;
  fixturesUpserted: number;
  changesDetected: number;
  errorMessage: string | null;
  startedAt: string;
}

const SELECT_CLASS =
  "rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none";

export function AdminSyncPanel({ syncRuns }: { syncRuns: AdminSyncRunRow[] }) {
  const router = useRouter();
  const [runningJob, setRunningJob] = useState<
    "fixtures" | "broadcasts" | null
  >(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [jobFilter, setJobFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const jobOptions = useMemo(() => {
    const set = new Set<string>();
    for (const run of syncRuns) {
      set.add(run.jobName);
    }
    return Array.from(set).sort();
  }, [syncRuns]);

  const filteredRuns = useMemo(() => {
    return [...syncRuns]
      .sort(
        (a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      )
      .filter((run) => {
        if (jobFilter !== "all" && run.jobName !== jobFilter) return false;
        if (statusFilter !== "all" && run.status !== statusFilter) return false;
        return true;
      });
  }, [syncRuns, jobFilter, statusFilter]);

  async function triggerFixturesSync() {
    setRunningJob("fixtures");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sync", { method: "POST" });
      const data = (await res.json().catch(() => null)) as {
        fixturesUpserted?: number;
        error?: string;
      } | null;
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.ok
          ? `Sincronização de partidas concluída: ${data?.fixturesUpserted ?? 0} partidas atualizadas.`
          : `Sincronização de partidas falhou: ${data?.error ?? "verifique o histórico abaixo."}`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao sincronizar partidas.",
      });
    } finally {
      setRunningJob(null);
    }
  }

  async function triggerBroadcastsSync() {
    setRunningJob("broadcasts");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sync-broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as {
        fixturesUpdated?: number;
        requestsUsed?: number;
        error?: string;
        errorMessage?: string;
      } | null;
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.ok
          ? `Busca de canais (Gemini) concluída: ${data?.fixturesUpdated ?? 0} partidas atualizadas (${data?.requestsUsed ?? 0} lotes).`
          : `Busca de canais falhou: ${data?.error ?? data?.errorMessage ?? "verifique o histórico abaixo."}`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao buscar canais.",
      });
    } finally {
      setRunningJob(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cards de disparo manual */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col justify-between gap-4 rounded-lg border border-[#E4E7EC] bg-white p-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111827]">
              Partidas (API-Football)
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
              Atualiza datas, horários, status e placares das competições ativas
              para os próximos dias.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={triggerFixturesSync}
              disabled={runningJob !== null}
              className="cursor-pointer rounded-md bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
            >
              {runningJob === "fixtures"
                ? "Sincronizando partidas..."
                : "Sincronizar partidas agora"}
            </button>
          </div>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-lg border border-[#E4E7EC] bg-white p-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111827]">
              Canais de transmissão (Gemini)
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
              Consulta transmissões oficiais no Brasil via Gemini Grounding
              para partidas ainda sem canal confirmado.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={triggerBroadcastsSync}
              disabled={runningJob !== null}
              className="cursor-pointer rounded-md border border-[#0F3D2E] bg-white px-4 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#ECFDF5] disabled:opacity-50"
            >
              {runningJob === "broadcasts"
                ? "Buscando canais..."
                : "Buscar canais agora"}
            </button>
          </div>
        </section>
      </div>

      {feedback && (
        <p
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
          }`}
        >
          {feedback.message}
        </p>
      )}

      {/* Histórico de execuções */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Histórico de execuções ({filteredRuns.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar por job"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="all">Todos os jobs</option>
              {jobOptions.map((job) => (
                <option key={job} value={job}>
                  {job}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="all">Todos os status</option>
              <option value="succeeded">succeeded</option>
              <option value="failed">failed</option>
              <option value="running">running</option>
            </select>
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="rounded-lg border border-[#E4E7EC] bg-white p-6 text-xs text-[#4B5563]">
            Nenhuma execução encontrada com os filtros atuais.
          </div>
        ) : (
          <div className="divide-y divide-[#E4E7EC] rounded-lg border border-[#E4E7EC] bg-white">
            {filteredRuns.map((run) => (
              <div
                key={run.id}
                className="space-y-1 px-4 py-3 text-xs text-[#374151]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#111827]">{run.jobName}</strong>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        run.status === "failed"
                          ? "bg-red-50 text-red-700"
                          : run.status === "succeeded"
                            ? "bg-[#ECFDF5] text-[#065F46]"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {run.status}
                    </span>
                    <time
                      dateTime={run.startedAt}
                      className="text-[11px] text-[#6B7280] tabular-nums"
                    >
                      <LocalShortDate isoDate={run.startedAt} />{" "}
                      <LocalTime isoDate={run.startedAt} />
                    </time>
                  </span>
                  <span className="text-[#4B5563] tabular-nums">
                    Requisições: {run.requestsUsed}, Partidas:{" "}
                    {run.fixturesUpserted}, Mudanças: {run.changesDetected}
                  </span>
                </div>
                {run.errorMessage && (
                  <p className="break-words rounded bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800">
                    <strong>Erro:</strong> {run.errorMessage}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
