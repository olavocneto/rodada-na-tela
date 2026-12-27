"use client";

import { useEffect, useState } from "react";
import type { MarathonItem, MarathonMode } from "@/lib/domain/marathon";
import { getMarathonModeTitle } from "@/lib/domain/marathon-story";
import { renderMarathonStoryBlob } from "@/lib/marathon-story-canvas";

export function MarathonStoryModal({
  onClose,
  sequence,
  mode,
}: {
  onClose: () => void;
  sequence: MarathonItem[];
  mode: MarathonMode;
}) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    renderMarathonStoryBlob({ sequence, mode })
      .then((generatedBlob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(generatedBlob);
        setBlob(generatedBlob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Não foi possível gerar a imagem da maratona.");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sequence, mode]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const fileName = `rodada-na-tela-${mode === "all" ? "maratona" : mode}.png`;
  const title = `${getMarathonModeTitle(mode)} | Rodada na Tela`;

  function handleDownload() {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleShare() {
    if (!blob) return;
    const file = new File([blob], fileName, { type: "image/png" });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      setSharing(true);
      try {
        await navigator.share({
          files: [file],
          title,
          text: "Minha maratona de futebol no Rodada na Tela",
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      } finally {
        setSharing(false);
      }
    }

    handleDownload();
  }

  const supportsFileShare =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    blob !== null &&
    navigator.canShare({
      files: [new File([blob], fileName, { type: "image/png" })],
    });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-entrance flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h2
              id="story-modal-title"
              className="font-display text-2xl font-extrabold leading-none text-ink"
            >
              Compartilhar Story
            </h2>
            <p className="mt-1 text-sm text-muted">
              Salve ou envie direto para Instagram Stories e WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pré-visualização"
            className="cursor-pointer rounded-md p-2 text-sm font-semibold text-muted transition-[color,background-color,transform] duration-100 ease-out hover:bg-subtle hover:text-ink active:scale-[0.95]"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-y-auto overscroll-contain bg-subtle p-5">
          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          ) : !previewUrl ? (
            <div className="flex aspect-[9/16] w-full max-w-[260px] items-center justify-center rounded-lg bg-pitch text-sm font-medium text-on-pitch">
              Gerando imagem para Story...
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={`Pré-visualização do Story: ${title}`}
              className="max-h-[58dvh] w-auto rounded-lg border border-hairline-strong shadow-md"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline bg-surface px-5 py-4">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewUrl}
            className="cursor-pointer rounded-md border border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition-[color,background-color,border-color,transform] duration-100 ease-out hover:border-pitch hover:text-pitch active:scale-[0.97] disabled:opacity-50"
          >
            Baixar PNG
          </button>

          {supportsFileShare && (
            <button
              type="button"
              onClick={handleShare}
              disabled={!blob || sharing}
              className="cursor-pointer rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-on-pitch transition-[background-color,transform] duration-100 ease-out hover:bg-pitch-hover active:scale-[0.97] disabled:opacity-50"
            >
              {sharing ? "Abrindo..." : "Compartilhar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
