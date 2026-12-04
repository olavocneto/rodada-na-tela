"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatBrasiliaTime, getBrasiliaDateKey } from "@/lib/domain/schedule";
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
  defaultPlatform: Plataforma | null;
  defaultChannelName: string | null;
  defaultOfficialUrl: string | null;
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
}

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
  const [officialUrl, setOfficialUrl] = useState<string>(
    selectedFixture?.broadcasts[0]?.officialUrl ?? ""
  );
  const [regionCode, setRegionCode] = useState<string>(
    selectedFixture?.broadcasts[0]?.regionCode ?? "BR"
  );
  const [source, setSource] = useState<string>("");
  const [verifiedAtDate, setVerifiedAtDate] = useState<string>(() =>
    getBrasiliaDateKey(new Date())
  );
  const [editingCompId, setEditingCompId] = useState<string>("");
  const [compPlatform, setCompPlatform] = useState<Plataforma | "">("");
  const [compChannel, setCompChannel] = useState<string>("");
  const [compUrl, setCompUrl] = useState<string>("");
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
    setOfficialUrl(f.broadcasts[0]?.officialUrl ?? "");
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
          officialUrl: officialUrl || null,
          regionCode,
          source,
          verifiedAt: new Date(`${verifiedAtDate}T12:00:00-03:00`).toISOString(),
        }),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setFeedback(data.error ?? "Erro ao salvar correção.");
      } else {
        setFeedback("Correção manual salva e cache público invalidado.");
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

  function startEditCompetition(comp: AdminCompetitionRow) {
    setEditingCompId(comp.id);
    setCompPlatform(comp.defaultPlatform ?? "");
    setCompChannel(comp.defaultChannelName ?? "");
    setCompUrl(comp.defaultOfficialUrl ?? "");
  }

  async function saveCompetitionDefaults(compId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitionId: compId,
          defaultPlatform: compPlatform || null,
          defaultChannelName: compChannel || null,
          defaultOfficialUrl: compUrl || null,
        }),
      });
      if (res.ok) {
        setEditingCompId("");
        setFeedback("Regras padrão da competição atualizadas.");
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
          ? `Sync concluído: ${data.fixturesUpserted ?? 0} partidas atualizadas.`
          : `Sync falhou: ${data.error ?? "verifique sync_runs"}`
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="text-xs text-zinc-300">
          Administrador autenticado:{" "}
          <strong className="text-emerald-400">{adminEmail}</strong>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerManualSync}
            disabled={busy}
            className="cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Executar sync manual
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
          >
            Sair
          </button>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
        >
          {feedback}
        </p>
      )}

      {/* Fila needs_review */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">
          Fila de revisão (needs_review: {reviewQueue.length})
        </h2>
        {reviewQueue.length === 0 ? (
          <p className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-xs text-zinc-400">
            Nenhuma partida com divergência upstream pendente de revisão.
          </p>
        ) : (
          <div className="space-y-2">
            {reviewQueue.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/20 p-4"
              >
                <div className="text-xs">
                  <p className="font-bold text-white">
                    {item.homeTeamName} x {item.awayTeamName}
                  </p>
                  <p className="text-zinc-400">
                    Efetivo: {formatBrasiliaTime(item.effectiveKickoffAt)} (
                    {item.effectiveStatus}) · API:{" "}
                    {formatBrasiliaTime(item.syncedKickoffAt)} (
                    {item.syncedStatus})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "accept_api")}
                    disabled={busy}
                    className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
                  >
                    Aceitar API
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(item.id, "keep_override")}
                    disabled={busy}
                    className="cursor-pointer rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950"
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
      <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <h2 className="text-lg font-bold text-white">
          Aplicar Correção Manual Auditada
        </h2>

        <form onSubmit={handleCorrectionSubmit} className="space-y-4">
          <label className="block space-y-1 text-xs text-zinc-300">
            <span>Partida</span>
            <select
              value={selectedFixtureId}
              onChange={(e) => selectFixture(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              {fixtures.map((f) => (
                <option key={f.id} value={f.id}>
                  {getBrasiliaDateKey(new Date(f.effectiveKickoffAt))} ·{" "}
                  {formatBrasiliaTime(f.effectiveKickoffAt)} — {f.homeTeam.name}{" "}
                  x {f.awayTeam.name} ({f.competition.shortName})
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Data (BRT)</span>
              <input
                type="date"
                value={kickoffDateBrt}
                onChange={(e) => setKickoffDateBrt(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Horário (BRT)</span>
              <input
                type="time"
                value={kickoffTimeBrt}
                onChange={(e) => setKickoffTimeBrt(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Situação da Partida</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SituacaoPartida)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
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
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Estado da Transmissão</span>
              <select
                value={broadcastStatus}
                onChange={(e) =>
                  setBroadcastStatus(e.target.value as EstadoTransmissao)
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="confirmed">Transmissão confirmada</option>
                <option value="unconfirmed">Transmissão não confirmada</option>
                <option value="not_on_supported_platforms">
                  Fora do YouTube/Disney+
                </option>
              </select>
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Plataforma</span>
              <select
                value={platform}
                onChange={(e) =>
                  setPlatform(e.target.value as Plataforma | "")
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="">Nenhuma</option>
                <option value="youtube">YouTube — gratuito</option>
                <option value="disney_plus">Disney+ — requer assinatura</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Região</span>
              <input
                type="text"
                value={regionCode}
                onChange={(e) => setRegionCode(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Canal</span>
              <input
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="Ex.: CazéTV"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>URL oficial</span>
              <input
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://www.youtube.com/@CazeTV"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Fonte da verificação (obrigatório)</span>
              <input
                type="text"
                required
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Ex.: Programação oficial CazéTV / CBF"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="block space-y-1 text-xs text-zinc-300">
              <span>Data da verificação (obrigatório)</span>
              <input
                type="date"
                required
                value={verifiedAtDate}
                onChange={(e) => setVerifiedAtDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy || !selectedFixture}
            className="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Salvar correção manual
          </button>
        </form>
      </section>

      {/* Competições ativas */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Competições</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {competitions.map((comp) => (
            <div
              key={comp.id}
              className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">{comp.name}</p>
                  <p className="text-zinc-400">
                    Padrão: {comp.defaultPlatform ?? "Sem padrão"}
                    {comp.defaultChannelName
                      ? ` · ${comp.defaultChannelName}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditCompetition(comp)}
                    className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:border-zinc-500"
                  >
                    Regra padrão
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompetition(comp)}
                    disabled={busy}
                    className={`cursor-pointer rounded-lg px-3 py-1 font-bold ${
                      comp.isActive
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {comp.isActive ? "Ativa" : "Inativa"}
                  </button>
                </div>
              </div>

              {editingCompId === comp.id && (
                <div className="grid gap-2 border-t border-zinc-800 pt-3">
                  <select
                    value={compPlatform}
                    onChange={(e) =>
                      setCompPlatform(e.target.value as Plataforma | "")
                    }
                    className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">Sem plataforma padrão</option>
                    <option value="youtube">YouTube — gratuito</option>
                    <option value="disney_plus">
                      Disney+ — requer assinatura
                    </option>
                  </select>
                  <input
                    type="text"
                    value={compChannel}
                    onChange={(e) => setCompChannel(e.target.value)}
                    placeholder="Canal padrão (ex.: CazéTV)"
                    className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="url"
                    value={compUrl}
                    onChange={(e) => setCompUrl(e.target.value)}
                    placeholder="URL oficial padrão"
                    className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => saveCompetitionDefaults(comp.id)}
                      disabled={busy}
                      className="cursor-pointer rounded-lg bg-emerald-500 px-3 py-1 font-bold text-zinc-950"
                    >
                      Salvar padrão
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCompId("")}
                      className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 text-zinc-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Últimos sync_runs */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">
          Histórico recente de sincronização
        </h2>
        <div className="space-y-2">
          {syncRuns.map((run) => (
            <div
              key={run.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-2.5 text-xs text-zinc-300"
            >
              <span>
                <strong>{run.jobName}</strong> · {run.status}
              </span>
              <span className="text-zinc-400">
                Req: {run.requestsUsed} · Partidas: {run.fixturesUpserted} ·
                Mudanças: {run.changesDetected}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
