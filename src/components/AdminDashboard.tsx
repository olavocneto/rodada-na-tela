"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatBrasiliaTime, getBrasiliaDateKey } from "@/lib/domain/schedule";
import { LocalShortDate, LocalTime } from "./LocalDateTime";
import type {
  EstadoTransmissao,
  Partida,
  Plataforma,
  SituacaoPartida,
} from "@/lib/domain/types";

export interface AdminCompetitionRow {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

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

export interface AdminReviewItem {
  id: string;
  homeTeamName: string;
  awayTeamName: string;
  syncedKickoffAt: string;
  syncedStatus: string;
  effectiveKickoffAt: string;
  effectiveStatus: string;
  broadcastSummary?: string | null;
}

const INPUT_CLASS =
  "w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none";

export function AdminDashboard({
  adminEmail,
  fixtures,
  reviewQueue,
  competitions,
  syncRuns,
}: {
  adminEmail: string;
  fixtures: Partida[];
  reviewQueue: AdminReviewItem[];
  competitions: AdminCompetitionRow[];
  syncRuns: AdminSyncRunRow[];
}) {
  const router = useRouter();
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>(
    fixtures[0]?.id ?? ""
  );
  const selectedFixture =
    fixtures.find((f) => f.id === selectedFixtureId) ?? null;

  const [kickoffDateBrt, setKickoffDateBrt] = useState<string>(() =>
    selectedFixture
      ? getBrasiliaDateKey(new Date(selectedFixture.effectiveKickoffAt))
      : ""
  );
  const [kickoffTimeBrt, setKickoffTimeBrt] = useState<string>(() =>
    selectedFixture
      ? formatBrasiliaTime(selectedFixture.effectiveKickoffAt)
      : ""
  );
  const [status, setStatus] = useState<SituacaoPartida>(
    selectedFixture?.effectiveStatus ?? "scheduled"
  );
  const [broadcastStatus, setBroadcastStatus] = useState<EstadoTransmissao>(
    selectedFixture?.broadcasts[0]?.status ?? "unconfirmed"
  );
  const [platform, setPlatform] = useState<Plataforma | "">(
    selectedFixture?.broadcasts[0]?.platform ?? ""
  );
  const [channelName, setChannelName] = useState<string>(
    selectedFixture?.broadcasts[0]?.channelName ?? ""
  );
  const [regionCode, setRegionCode] = useState<string>(
    selectedFixture?.broadcasts[0]?.regionCode ?? "BR"
  );
  const [source, setSource] = useState<string>("");
  const [verifiedAtDate, setVerifiedAtDate] = useState<string>(() =>
    getBrasiliaDateKey(new Date())
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function selectFixture(id: string) {
    setSelectedFixtureId(id);
    const f = fixtures.find((item) => item.id === id);
    if (!f) return;
    setKickoffDateBrt(getBrasiliaDateKey(new Date(f.effectiveKickoffAt)));
    setKickoffTimeBrt(formatBrasiliaTime(f.effectiveKickoffAt));
    setStatus(f.effectiveStatus);
    setBroadcastStatus(f.broadcasts[0]?.status ?? "unconfirmed");
    setPlatform(f.broadcasts[0]?.platform ?? "");
    setChannelName(f.broadcasts[0]?.channelName ?? "");
    setRegionCode(f.broadcasts[0]?.regionCode ?? "BR");
  }

  async function handleCorrectionSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedFixture) return;
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/corrections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fixtureId: selectedFixture.id,
          kickoffDateBrt,
          kickoffTimeBrt,
          status,
          broadcastStatus,
          platform: platform || null,
          channelName: channelName || null,
          regionCode,
          source,
          verifiedAt: new Date(`${verifiedAtDate}T12:00:00-03:00`).toISOString(),
        }),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setFeedback(data.error ?? "Erro ao salvar correção.");
      } else {
        setFeedback("Correção manual salva e cache público atualizado.");
        setSource("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewAction(
    fixtureId: string,
    action: "accept_api" | "keep_override"
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, action }),
      });
      if (res.ok) {
        setFeedback("Revisão registrada e fila atualizada.");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleCompetition(comp: AdminCompetitionRow) {
    setBusy(true);
    try {
      await fetch("/api/admin/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitionId: comp.id,
          isActive: !comp.isActive,
        }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function triggerManualSync() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sync", { method: "POST" });
      const data = (await res.json()) as {
        status?: string;
        fixturesUpserted?: number;
        error?: string;
      };
      setFeedback(
        res.ok
          ? `Sincronização concluída: ${data.fixturesUpserted ?? 0} partidas atualizadas.`
          : `Sincronização falhou: ${data.error ?? "verifique o histórico abaixo."}`
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function triggerBroadcastsSync(fixtureId?: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sync-broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fixtureId ? { fixtureId, force: true } : {}),
      });
      const data = (await res.json()) as {
        status?: string;
        fixturesUpdated?: number;
        requestsUsed?: number;
        error?: string;
        errorMessage?: string;
      };
      setFeedback(
        res.ok
          ? `Busca de canais (Gemini) concluída: ${data.fixturesUpdated ?? 0} partidas atualizadas (${data.requestsUsed ?? 0} lotes).`
          : `Busca de canais falhou: ${data.error ?? data.errorMessage ?? "verifique o histórico abaixo."}`
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E7EC] bg-[#F2F4F7] p-4">
        <div className="text-xs text-[#374151]">
          Administrador autenticado:{" "}
          <strong className="text-[#111827]">{adminEmail}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerManualSync}
            disabled={busy}
            className="cursor-pointer rounded-md bg-[#0F3D2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
          >
            Sincronizar partidas (API-Football)
          </button>
          <button
            type="button"
            onClick={() => triggerBroadcastsSync()}
            disabled={busy}
            className="cursor-pointer rounded-md border border-[#0F3D2E] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#ECFDF5] disabled:opacity-50"
          >
            Buscar canais (Gemini)
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:border-[#9CA3AF]"
          >
            Sair
          </button>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#065F46]"
        >
          {feedback}
        </p>
      )}

      {/* Fila de revisão */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Fila de revisão ({reviewQueue.length})
        </h2>
        {reviewQueue.length === 0 ? (
          <p className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-4 text-xs text-[#4B5563]">
            Nenhuma partida com divergência pendente de revisão.
          </p>
        ) : (
          <div className="space-y-2.5">
            {reviewQueue.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-bold text-[#111827]">
                    {item.homeTeamName} x {item.awayTeamName}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p className="text-[#374151]">
                      <strong>Publicado:</strong>{" "}
                      {formatBrasiliaTime(item.effectiveKickoffAt)} (
                      {item.effectiveStatus})
                    </p>
                    <p className="text-[#374151]">
                      <strong>API-Football:</strong>{" "}
                      {formatBrasiliaTime(item.syncedKickoffAt)} (
                      {item.syncedStatus})
                    </p>
                  </div>
                  {item.broadcastSummary && (
                    <p className="text-[#374151]">
                      <strong>Transmissão (IA):</strong> {item.broadcastSummary}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => selectFixture(item.id)}
                    className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:border-[#9CA3AF]"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "accept_api")}
                    disabled={busy}
                    className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#9CA3AF]"
                  >
                    Aceitar API
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "keep_override")}
                    disabled={busy}
                    className="cursor-pointer rounded-md bg-[#0F3D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14533E]"
                  >
                    Manter correção
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Formulário de Correção Manual Auditada */}
      <section className="space-y-4 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-6">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Aplicar Correção Manual Auditada
        </h2>

        <form onSubmit={handleCorrectionSubmit} className="space-y-4">
          <label className="block space-y-1 text-xs font-medium text-[#374151]">
            <span>Partida</span>
            <select
              value={selectedFixtureId}
              onChange={(e) => selectFixture(e.target.value)}
              className={INPUT_CLASS}
            >
              {fixtures.map((f) => (
                <option key={f.id} value={f.id}>
                  {getBrasiliaDateKey(new Date(f.effectiveKickoffAt))}{" "}
                  {formatBrasiliaTime(f.effectiveKickoffAt)} — {f.homeTeam.name}{" "}
                  x {f.awayTeam.name} ({f.competition.shortName})
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Data (Brasília)</span>
              <input
                type="date"
                value={kickoffDateBrt}
                onChange={(e) => setKickoffDateBrt(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Horário (Brasília)</span>
              <input
                type="time"
                value={kickoffTimeBrt}
                onChange={(e) => setKickoffTimeBrt(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Situação da Partida</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SituacaoPartida)}
                className={INPUT_CLASS}
              >
                <option value="scheduled">Agendada</option>
                <option value="live">Ao vivo</option>
                <option value="finished">Encerrada</option>
                <option value="postponed">Adiada</option>
                <option value="cancelled">Cancelada</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Estado da Transmissão</span>
              <select
                value={broadcastStatus}
                onChange={(e) =>
                  setBroadcastStatus(e.target.value as EstadoTransmissao)
                }
                className={INPUT_CLASS}
              >
                <option value="confirmed">Transmissão confirmada</option>
                <option value="unconfirmed">Transmissão não confirmada</option>
                <option value="not_on_supported_platforms">
                  Sem transmissão no Brasil
                </option>
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Plataforma</span>
              <select
                value={platform}
                onChange={(e) =>
                  setPlatform(e.target.value as Plataforma | "")
                }
                className={INPUT_CLASS}
              >
                <option value="">Nenhuma</option>
                <option value="youtube">YouTube (gratuito)</option>
                <option value="tv_aberta">TV Aberta (gratuito)</option>
                <option value="disney_plus">Disney+ (assinatura)</option>
                <option value="tv_fechada">TV Fechada (assinatura)</option>
                <option value="ppv">Pay-per-view / Premiere</option>
                <option value="streaming_pago">Streaming pago</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Região</span>
              <input
                type="text"
                value={regionCode}
                onChange={(e) => setRegionCode(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Canal</span>
              <input
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="Ex.: Globo, SporTV, CazéTV, Premiere"
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  selectedFixture && triggerBroadcastsSync(selectedFixture.id)
                }
                disabled={busy || !selectedFixture}
                className="cursor-pointer rounded-md border border-[#0F3D2E] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#ECFDF5] disabled:opacity-50"
              >
                Re-buscar canais desta partida (Gemini)
              </button>
            </div>
          </div>

          {selectedFixture &&
            selectedFixture.broadcasts.some(
              (b) => b.sourceType === "ai_grounded"
            ) && (
              <div className="space-y-1.5 rounded-md border border-[#E4E7EC] bg-white p-3 text-xs text-[#374151]">
                <p className="font-semibold text-[#111827]">
                  Canais atuais (Gemini Grounding):{" "}
                  {selectedFixture.broadcasts
                    .map((b) =>
                      b.status === "confirmed"
                        ? `${b.channelName ?? b.platform} (${b.confidence ?? "-"})`
                        : b.status
                    )
                    .join(", ")}
                </p>
                {selectedFixture.broadcasts[0]?.sourceUrls &&
                  selectedFixture.broadcasts[0].sourceUrls.length > 0 && (
                    <ul className="list-inside list-disc space-y-0.5 text-[11px] text-[#4B5563]">
                      {selectedFixture.broadcasts[0].sourceUrls.map((src) => (
                        <li key={src.url}>
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline hover:text-[#0F3D2E]"
                          >
                            {src.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Fonte da verificação (obrigatório)</span>
              <input
                type="text"
                required
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Ex.: Programação oficial CazéTV / CBF"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Data da verificação (obrigatório)</span>
              <input
                type="date"
                required
                value={verifiedAtDate}
                onChange={(e) => setVerifiedAtDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy || !selectedFixture}
            className="cursor-pointer rounded-md bg-[#0F3D2E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
          >
            Salvar correção manual
          </button>
        </form>
      </section>

      {/* Competições ativas */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Competições ativas
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {competitions.map((comp) => (
            <div
              key={comp.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E7EC] bg-white px-4 py-3 text-xs"
            >
              <p className="font-semibold text-[#111827]">{comp.name}</p>
              <button
                type="button"
                onClick={() => toggleCompetition(comp)}
                disabled={busy}
                className={`cursor-pointer rounded px-3 py-1 font-semibold ${
                  comp.isActive
                    ? "bg-[#ECFDF5] text-[#065F46]"
                    : "bg-[#F2F4F7] text-[#4B5563]"
                }`}
              >
                {comp.isActive ? "Ativa" : "Inativa"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Histórico recente de sincronização */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Histórico recente de sincronização
        </h2>
        <div className="divide-y divide-[#E4E7EC] rounded-lg border border-[#E4E7EC] bg-white">
          {[...syncRuns]
            .sort(
              (a, b) =>
                new Date(b.startedAt).getTime() -
                new Date(a.startedAt).getTime()
            )
            .slice(0, 10)
            .map((run) => (
            <div
              key={run.id}
              className="space-y-1 px-4 py-2.5 text-xs text-[#374151]"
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
                  Requisições: {run.requestsUsed}, Partidas: {run.fixturesUpserted}
                  , Mudanças: {run.changesDetected}
                </span>
              </div>
              {run.errorMessage && (
                <p className="rounded bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800 break-words">
                  <strong>Erro:</strong> {run.errorMessage}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
