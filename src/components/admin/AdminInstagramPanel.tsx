"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalShortDate, LocalTime } from "@/components/LocalDateTime";
import type { InstagramFeedMode } from "@/lib/instagram/planner";
import type {
  InstagramPublishRunResult,
  InstagramPublishTarget,
} from "@/lib/instagram/publish";
import type { InstagramConfigStatus } from "@/lib/instagram/supabase-store";

export interface AdminSocialPublicationRow {
  id: string;
  publicationType: "feed" | "story";
  dateKeyBrt: string;
  slotIndex: number;
  status: "pending" | "published" | "failed" | "skipped";
  matchCount: number;
  slideCount: number;
  caption: string | null;
  imageUrls: string[];
  instagramContainerId: string | null;
  instagramMediaId: string | null;
  errorMessage: string | null;
  createdAt: string;
  publishedAt: string | null;
}

interface AdminInstagramPanelProps {
  dateKeyBrt: string;
  dateLabelPtBr: string;
  matchCount: number;
  feedMode: InstagramFeedMode;
  feedSlideCount: number;
  storySlideCount: number;
  caption: string;
  config: InstagramConfigStatus;
  publications: AdminSocialPublicationRow[];
  publicationsTableWarning: string | null;
}

const TARGET_OPTIONS: Array<{
  value: "both" | "feed" | "story";
  label: string;
  targets: InstagramPublishTarget[];
}> = [
  { value: "both", label: "Feed + Stories", targets: ["feed", "story"] },
  { value: "feed", label: "Apenas Feed", targets: ["feed"] },
  { value: "story", label: "Apenas Stories", targets: ["story"] },
];

export function AdminInstagramPanel({
  dateKeyBrt,
  dateLabelPtBr,
  matchCount,
  feedMode,
  feedSlideCount,
  storySlideCount,
  caption,
  config,
  publications,
  publicationsTableWarning,
}: AdminInstagramPanelProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(dateKeyBrt);
  const [previewVariant, setPreviewVariant] = useState<"feed" | "story">(
    "feed"
  );
  const [targetMode, setTargetMode] = useState<"both" | "feed" | "story">(
    "both"
  );
  const [forceRepublish, setForceRepublish] = useState(false);
  const [runningAction, setRunningAction] = useState<
    "publish" | "dryRun" | null
  >(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
    result?: InstagramPublishRunResult;
  } | null>(null);

  const activeSlideCount =
    previewVariant === "feed" ? feedSlideCount : storySlideCount;

  function handleDateChange(nextDate: string) {
    setSelectedDate(nextDate);
    if (nextDate) {
      router.push(`/admin/instagram?date=${encodeURIComponent(nextDate)}`);
    }
  }

  async function handleCopyCaption() {
    if (!caption) return;
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      setCopiedCaption(false);
    }
  }

  async function triggerPublish(dryRun: boolean) {
    setRunningAction(dryRun ? "dryRun" : "publish");
    setFeedback(null);

    const targets =
      TARGET_OPTIONS.find((opt) => opt.value === targetMode)?.targets ?? [
        "feed",
        "story",
      ];

    try {
      const response = await fetch("/api/admin/instagram/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKeyBrt,
          targets,
          dryRun,
          force: forceRepublish,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (InstagramPublishRunResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setFeedback({
          type: "error",
          message:
            data?.error ??
            (data && "errorMessage" in data && data.errorMessage
              ? data.errorMessage
              : "Falha ao executar rotina do Instagram."),
          result:
            data && "items" in data
              ? (data as InstagramPublishRunResult)
              : undefined,
        });
      } else if (data && "items" in data) {
        const runResult = data as InstagramPublishRunResult;
        const summary = dryRun
          ? `Simulação concluída para ${runResult.dateKeyBrt}: ${runResult.items.length} item(ns) validados (${runResult.feedSlideCount} card(s) de Feed, ${runResult.storySlideCount} Story/Stories).`
          : runResult.status === "skipped"
            ? `Nenhuma nova publicação realizada (${runResult.skippedCount} item(ns) já publicados ou sem partidas confirmadas).`
            : `Publicação concluída: ${runResult.publishedCount} item(ns) publicado(s), ${runResult.skippedCount} pulado(s), ${runResult.requestsUsed} requisição(ões) na Meta API.`;

        setFeedback({
          type: runResult.status === "skipped" ? "info" : "success",
          message: summary,
          result: runResult,
        });
      }

      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Erro de conexão ao disparar publicação no Instagram.",
      });
    } finally {
      setRunningAction(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Status & Cron Banner */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#111827]">
              Rotina automática (pg_cron)
            </h2>
            <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
              Qua · Sáb · Dom · 08:00 BRT
            </span>
          </div>
          <p className="mt-2 text-xs text-[#4B5563]">
            Executa automaticamente às <strong>08:00 (horário de Brasília)</strong>{" "}
            toda quarta-feira, sábado e domingo (<code>0 11 * * 0,3,6</code> UTC),
            após o sync de partidas (06:00) e de canais (06:15). Publica apenas
            partidas com <strong>Transmissão Confirmada</strong>.
          </p>
        </div>

        <div className="rounded-lg border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#111827]">
              Credenciais da Meta Graph API
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                config.isReadyToPublish
                  ? "bg-[#ECFDF5] text-[#065F46]"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {config.isReadyToPublish
                ? "Pronto para publicar"
                : "Configuração pendente"}
            </span>
          </div>
          <ul className="mt-2.5 space-y-1 text-xs text-[#4B5563]">
            <li>
              <span className="font-mono text-[11px]">INSTAGRAM_USER_ID</span>:{" "}
              <strong
                className={
                  config.hasInstagramUserId
                    ? "text-[#065F46]"
                    : "text-amber-700"
                }
              >
                {config.hasInstagramUserId ? "configurado" : "ausente"}
              </strong>
            </li>
            <li>
              <span className="font-mono text-[11px]">
                INSTAGRAM_ACCESS_TOKEN
              </span>
              :{" "}
              <strong
                className={
                  config.hasInstagramAccessToken
                    ? "text-[#065F46]"
                    : "text-amber-700"
                }
              >
                {config.hasInstagramAccessToken ? "configurado" : "ausente"}
              </strong>
            </li>
            <li>
              <span className="font-mono text-[11px]">
                INSTAGRAM_GRAPH_API_BASE
              </span>
              :{" "}
              <span className="font-mono text-[11px] text-[#374151]">
                {config.graphApiBase}
              </span>
            </li>
          </ul>
        </div>
      </section>

      {publicationsTableWarning && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>Atenção:</strong> {publicationsTableWarning}
        </div>
      )}

      {/* Controls & Action Bar */}
      <section className="rounded-lg border border-[#E4E7EC] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="ig-date"
                className="block text-[11px] font-semibold uppercase tracking-wide text-[#4B5563]"
              >
                Data da agenda (BRT)
              </label>
              <input
                id="ig-date"
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="mt-1 rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ig-target"
                className="block text-[11px] font-semibold uppercase tracking-wide text-[#4B5563]"
              >
                Destino
              </label>
              <select
                id="ig-target"
                value={targetMode}
                onChange={(e) =>
                  setTargetMode(e.target.value as "both" | "feed" | "story")
                }
                className="mt-1 rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
              >
                {TARGET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 pb-1.5 text-xs text-[#374151]">
              <input
                type="checkbox"
                checked={forceRepublish}
                onChange={(e) => setForceRepublish(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#D0D5DD] accent-[#0F3D2E]"
              />
              Forçar republicação (ignora idempotência)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerPublish(true)}
              disabled={runningAction !== null || matchCount === 0}
              className="cursor-pointer rounded-md border border-[#0F3D2E] bg-white px-4 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#ECFDF5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {runningAction === "dryRun"
                ? "Simulando..."
                : "Simular (Dry Run)"}
            </button>

            <button
              type="button"
              onClick={() => triggerPublish(false)}
              disabled={
                runningAction !== null ||
                matchCount === 0 ||
                !config.isReadyToPublish
              }
              title={
                !config.isReadyToPublish
                  ? "Configure INSTAGRAM_USER_ID, INSTAGRAM_ACCESS_TOKEN e SUPABASE_SECRET_KEY para publicar."
                  : undefined
              }
              className="cursor-pointer rounded-md bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14533E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {runningAction === "publish"
                ? "Publicando no Instagram..."
                : "Publicar no Instagram agora"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#F2F4F7] pt-3 text-xs text-[#4B5563]">
          <span>
            Agenda:{" "}
            <strong className="capitalize text-[#111827]">
              {dateLabelPtBr}
            </strong>
          </span>
          <span>
            Partidas confirmadas:{" "}
            <strong className="text-[#111827] tabular-nums">{matchCount}</strong>
          </span>
          <span>
            Feed:{" "}
            <strong className="text-[#111827]">
              {feedMode === "none"
                ? "nenhum"
                : feedMode === "single"
                  ? "1 imagem (4:5)"
                  : `Carrossel de ${feedSlideCount} cards (4:5)`}
            </strong>
          </span>
          <span>
            Stories:{" "}
            <strong className="text-[#111827]">
              {storySlideCount === 0
                ? "nenhum"
                : `${storySlideCount} ${storySlideCount === 1 ? "story" : "stories"} (9:16)`}
            </strong>
          </span>
        </div>

        {feedback && (
          <div
            role="status"
            className={`space-y-2 rounded-md border px-4 py-3 text-xs ${
              feedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : feedback.type === "info"
                  ? "border-blue-200 bg-blue-50 text-blue-900"
                  : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
            }`}
          >
            <p className="font-medium">{feedback.message}</p>
            {feedback.result && feedback.result.items.length > 0 && (
              <ul className="space-y-1 text-[11px] opacity-90">
                {feedback.result.items.map((item) => (
                  <li key={`${item.publicationType}-${item.slotIndex}`}>
                    •{" "}
                    <strong>
                      {item.publicationType === "feed"
                        ? "Feed"
                        : `Story #${item.slotIndex + 1}`}
                    </strong>
                    : {item.status}
                    {item.instagramMediaId
                      ? ` (media_id: ${item.instagramMediaId})`
                      : ""}
                    {item.reason ? ` — ${item.reason}` : ""}
                    {item.errorMessage ? ` — ${item.errorMessage}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Live Preview + Caption */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-lg border border-[#E4E7EC] bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111827]">
                Preview dos criativos (JPEG sRGB)
              </h2>
              <p className="text-xs text-[#4B5563]">
                Renderizado em tempo real com o mesmo motor enviado à Meta API.
              </p>
            </div>

            <div className="inline-flex rounded-md border border-[#D0D5DD] bg-[#F9FAFB] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPreviewVariant("feed")}
                className={`cursor-pointer rounded px-3 py-1 font-semibold transition ${
                  previewVariant === "feed"
                    ? "bg-[#0F3D2E] text-white"
                    : "text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                Feed 4:5 ({feedSlideCount})
              </button>
              <button
                type="button"
                onClick={() => setPreviewVariant("story")}
                className={`cursor-pointer rounded px-3 py-1 font-semibold transition ${
                  previewVariant === "story"
                    ? "bg-[#0F3D2E] text-white"
                    : "text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                Stories 9:16 ({storySlideCount})
              </button>
            </div>
          </div>

          {activeSlideCount === 0 ? (
            <div className="rounded-md border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-8 text-center text-xs text-[#6B7280]">
              Nenhuma partida com transmissão confirmada nesta data. A rotina
              automática pulará a publicação sem erro.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: activeSlideCount }).map((_, idx) => {
                const previewUrl = `/api/admin/instagram/preview?type=${previewVariant}&slide=${idx}&date=${encodeURIComponent(dateKeyBrt)}`;
                return (
                  <figure
                    key={`${previewVariant}-${dateKeyBrt}-${idx}`}
                    className="space-y-2 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-2.5"
                  >
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-md bg-[#082E22]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt={`Preview ${previewVariant === "feed" ? "Feed" : "Story"} slide ${idx + 1}`}
                        loading="lazy"
                        className={`w-full object-cover ${
                          previewVariant === "feed"
                            ? "aspect-[4/5]"
                            : "aspect-[9/16]"
                        }`}
                      />
                    </a>
                    <figcaption className="flex items-center justify-between text-[11px] text-[#4B5563]">
                      <span className="font-semibold">
                        {previewVariant === "feed"
                          ? `Feed · Card ${idx + 1}/${activeSlideCount}`
                          : `Story ${idx + 1}/${activeSlideCount}`}
                      </span>
                      <a
                        href={previewUrl}
                        download={`rodada-na-tela-${dateKeyBrt}-${previewVariant}-${idx + 1}.jpg`}
                        className="font-semibold text-[#0F3D2E] hover:underline"
                      >
                        Baixar JPEG
                      </a>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#E4E7EC] bg-white p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#111827]">
                Legenda do Feed
              </h2>
              <span className="text-[11px] text-[#6B7280] tabular-nums">
                {caption.length} / 2200
              </span>
            </div>

            {caption ? (
              <pre className="max-h-[460px] overflow-y-auto whitespace-pre-wrap rounded-md border border-[#E4E7EC] bg-[#F9FAFB] p-3 font-sans text-xs leading-relaxed text-[#1F2937]">
                {caption}
              </pre>
            ) : (
              <p className="rounded-md border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-4 text-xs text-[#6B7280]">
                Sem legenda gerada para esta data.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyCaption}
            disabled={!caption}
            className="w-full cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#374151] transition hover:border-[#0F3D2E] hover:text-[#0F3D2E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copiedCaption ? "Legenda copiada!" : "Copiar legenda"}
          </button>
        </div>
      </section>

      {/* Publication History */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Histórico de publicações ({publications.length})
        </h2>

        {publications.length === 0 ? (
          <div className="rounded-lg border border-[#E4E7EC] bg-white p-6 text-xs text-[#4B5563]">
            Nenhuma publicação registrada ainda.
          </div>
        ) : (
          <div className="divide-y divide-[#E4E7EC] rounded-lg border border-[#E4E7EC] bg-white">
            {publications.map((pub) => (
              <div
                key={pub.id}
                className="space-y-1.5 px-4 py-3 text-xs text-[#374151]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#111827]">
                      {pub.publicationType === "feed"
                        ? "Feed"
                        : `Story #${pub.slotIndex + 1}`}
                    </strong>
                    <span className="font-mono text-[11px] text-[#4B5563]">
                      {pub.dateKeyBrt}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        pub.status === "published"
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : pub.status === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {pub.status}
                    </span>
                    <time
                      dateTime={pub.createdAt}
                      className="text-[11px] text-[#6B7280] tabular-nums"
                    >
                      <LocalShortDate isoDate={pub.createdAt} />{" "}
                      <LocalTime isoDate={pub.createdAt} />
                    </time>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4B5563] tabular-nums">
                    <span>
                      {pub.matchCount} partidas · {pub.slideCount} slide(s)
                    </span>
                    {pub.instagramMediaId && (
                      <span className="font-mono text-[#065F46]">
                        media_id: {pub.instagramMediaId}
                      </span>
                    )}
                  </div>
                </div>

                {pub.imageUrls.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {pub.imageUrls.map((url, idx) => (
                      <a
                        key={`${pub.id}-img-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-[#D0D5DD] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#0F3D2E] hover:border-[#0F3D2E]"
                      >
                        Slide {idx + 1} ↗
                      </a>
                    ))}
                  </div>
                )}

                {pub.errorMessage && (
                  <p className="break-words rounded bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800">
                    <strong>Detalhe:</strong> {pub.errorMessage}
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
