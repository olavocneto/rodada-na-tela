"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { formatBrasiliaTime, getBrasiliaDateKey } from "@/lib/domain/schedule";
import type {
  EstadoTransmissao,
  Partida,
  Plataforma,
  SituacaoPartida,
} from "@/lib/domain/types";

const INPUT_CLASS =
  "w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none";

const BROADCAST_LABELS: Record<EstadoTransmissao, string> = {
  confirmed: "Confirmada",
  unconfirmed: "Não confirmada",
  not_on_supported_platforms: "Sem transmissão BR",
};

function getPrimaryBroadcastStatus(fixture: Partida): EstadoTransmissao {
  return fixture.broadcasts[0]?.status ?? "unconfirmed";
}

export function AdminFixturesPanel({
  fixtures,
  initialFixtureId,
}: {
  fixtures: Partida[];
  initialFixtureId?: string;
}) {
  const router = useRouter();

  const initialSelected = useMemo(() => {
    if (initialFixtureId) {
      const match = fixtures.find((f) => f.id === initialFixtureId);
      if (match) return match;
    }
    return fixtures[0] ?? null;
  }, [fixtures, initialFixtureId]);

  const [selectedFixtureId, setSelectedFixtureId] = useState<string>(
    initialSelected?.id ?? ""
  );
  const selectedFixture =
    fixtures.find((f) => f.id === selectedFixtureId) ?? null;

  const [search, setSearch] = useState("");
  const [competitionFilter, setCompetitionFilter] = useState("all");
  const [broadcastFilter, setBroadcastFilter] = useState<
    "all" | EstadoTransmissao
  >("all");

  const [kickoffDateBrt, setKickoffDateBrt] = useState<string>(() =>
    initialSelected
      ? getBrasiliaDateKey(new Date(initialSelected.effectiveKickoffAt))
      : ""
  );
  const [kickoffTimeBrt, setKickoffTimeBrt] = useState<string>(() =>
    initialSelected
      ? formatBrasiliaTime(initialSelected.effectiveKickoffAt)
      : ""
  );
  const [status, setStatus] = useState<SituacaoPartida>(
    initialSelected?.effectiveStatus ?? "scheduled"
  );
  const [broadcastStatus, setBroadcastStatus] = useState<EstadoTransmissao>(
    initialSelected?.broadcasts[0]?.status ?? "unconfirmed"
  );
  const [platform, setPlatform] = useState<Plataforma | "">(
    initialSelected?.broadcasts[0]?.platform ?? ""
  );
  const [channelName, setChannelName] = useState<string>(
    initialSelected?.broadcasts[0]?.channelName ?? ""
  );
  const [regionCode, setRegionCode] = useState<string>(
    initialSelected?.broadcasts[0]?.regionCode ?? "BR"
  );
  const [source, setSource] = useState<string>("");
  const [verifiedAtDate, setVerifiedAtDate] = useState<string>(() =>
    getBrasiliaDateKey(new Date())
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const competitionOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of fixtures) {
      map.set(f.competition.slug, f.competition.shortName);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], "pt-BR")
    );
  }, [fixtures]);

  const filteredFixtures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fixtures.filter((f) => {
      if (
        competitionFilter !== "all" &&
        f.competition.slug !== competitionFilter
      ) {
        return false;
      }
      if (
        broadcastFilter !== "all" &&
        getPrimaryBroadcastStatus(f) !== broadcastFilter
      ) {
        return false;
      }
      if (q) {
        const haystack = `${f.homeTeam.name} ${f.awayTeam.name} ${f.competition.name} ${f.competition.shortName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [fixtures, search, competitionFilter, broadcastFilter]);

  function selectFixture(id: string) {
    setSelectedFixtureId(id);
    setFeedback(null);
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
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        ok?: boolean;
      } | null;
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data?.error ?? "Erro ao salvar correção.",
        });
      } else {
        setFeedback({
          type: "success",
          message: "Correção manual salva e cache público atualizado.",
        });
        setSource("");
        router.refresh();
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao salvar correção.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function triggerFixtureBroadcastSync(fixtureId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sync-broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, force: true }),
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
          ? `Busca de canais (Gemini) concluída: ${data?.fixturesUpdated ?? 0} partida(s) atualizada(s).`
          : `Busca de canais falhou: ${data?.error ?? data?.errorMessage ?? "erro desconhecido."}`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao buscar canais.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="grid gap-3 rounded-lg border border-[#E4E7EC] bg-white p-4 sm:grid-cols-3">
        <label className="block space-y-1 text-xs font-medium text-[#374151]">
          <span>Buscar time ou competição</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ex.: Flamengo, Brasileirão..."
            className={INPUT_CLASS}
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-[#374151]">
          <span>Competição</span>
          <select
            value={competitionFilter}
            onChange={(e) => setCompetitionFilter(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="all">Todas ({fixtures.length})</option>
            {competitionOptions.map(([slug, shortName]) => (
              <option key={slug} value={slug}>
                {shortName}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-medium text-[#374151]">
          <span>Transmissão</span>
          <select
            value={broadcastFilter}
            onChange={(e) =>
              setBroadcastFilter(e.target.value as "all" | EstadoTransmissao)
            }
            className={INPUT_CLASS}
          >
            <option value="all">Todas</option>
            <option value="confirmed">Confirmada</option>
            <option value="unconfirmed">Não confirmada</option>
            <option value="not_on_supported_platforms">
              Sem transmissão no Brasil
            </option>
          </select>
        </label>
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        {/* Lista de partidas */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#4B5563]">
            Mostrando {filteredFixtures.length} de {fixtures.length} partidas
          </p>

          {filteredFixtures.length === 0 ? (
            <div className="rounded-lg border border-[#E4E7EC] bg-white p-6 text-xs text-[#4B5563]">
              Nenhuma partida encontrada com os filtros atuais.
            </div>
          ) : (
            <div className="max-h-[680px] space-y-2 overflow-y-auto pr-1">
              {filteredFixtures.map((f) => {
                const isSelected = f.id === selectedFixtureId;
                const primaryStatus = getPrimaryBroadcastStatus(f);
                const channelLabel =
                  f.broadcasts[0]?.channelName ??
                  f.broadcasts[0]?.platform ??
                  null;

                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => selectFixture(f.id)}
                    className={`w-full cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      isSelected
                        ? "border-[#0F3D2E] bg-[#ECFDF5]/60 ring-1 ring-[#0F3D2E]"
                        : "border-[#E4E7EC] bg-white hover:border-[#9CA3AF]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                      <span className="font-semibold text-[#0F3D2E]">
                        {f.competition.shortName}
                      </span>
                      <span className="tabular-nums">
                        {getBrasiliaDateKey(new Date(f.effectiveKickoffAt))}{" "}
                        {formatBrasiliaTime(f.effectiveKickoffAt)}
                      </span>
                    </div>

                    <p className="mt-1 text-sm font-bold text-[#111827]">
                      {f.homeTeam.name} x {f.awayTeam.name}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          primaryStatus === "confirmed"
                            ? "bg-[#ECFDF5] text-[#065F46]"
                            : primaryStatus === "not_on_supported_platforms"
                              ? "bg-[#F2F4F7] text-[#4B5563]"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {primaryStatus === "confirmed" && channelLabel
                          ? channelLabel
                          : BROADCAST_LABELS[primaryStatus]}
                      </span>
                      {f.needsReview && (
                        <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-semibold text-[#92400E]">
                          Revisão pendente
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Painel de Correção Manual Auditada */}
        <section className="space-y-4 rounded-lg border border-[#E4E7EC] bg-white p-5 lg:sticky lg:top-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111827]">
              Correção Manual Auditada
            </h2>
            {selectedFixture ? (
              <p className="mt-1 text-xs text-[#4B5563]">
                Editando{" "}
                <strong className="text-[#111827]">
                  {selectedFixture.homeTeam.name} x{" "}
                  {selectedFixture.awayTeam.name}
                </strong>{" "}
                ({selectedFixture.competition.shortName})
              </p>
            ) : (
              <p className="mt-1 text-xs text-[#4B5563]">
                Selecione uma partida na lista para editar.
              </p>
            )}
          </div>

          {selectedFixture && (
            <form onSubmit={handleCorrectionSubmit} className="space-y-4">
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
                    onChange={(e) =>
                      setStatus(e.target.value as SituacaoPartida)
                    }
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
                    <option value="unconfirmed">
                      Transmissão não confirmada
                    </option>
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
                      triggerFixtureBroadcastSync(selectedFixture.id)
                    }
                    disabled={busy}
                    className="w-full cursor-pointer rounded-md border border-[#0F3D2E] bg-white px-3 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#ECFDF5] disabled:opacity-50"
                  >
                    Re-buscar canais (Gemini)
                  </button>
                </div>
              </div>

              {selectedFixture.broadcasts.some(
                (b) => b.sourceType === "ai_grounded"
              ) && (
                <div className="space-y-1.5 rounded-md border border-[#E4E7EC] bg-[#F9FAFB] p-3 text-xs text-[#374151]">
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
                disabled={busy}
                className="w-full cursor-pointer rounded-md bg-[#0F3D2E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50 sm:w-auto"
              >
                {busy ? "Salvando..." : "Salvar correção manual"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
