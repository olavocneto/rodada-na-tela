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
  const title = `${getMarathonModeTitle(mode)} — Rodada na Tela`;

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3.5">
          <div>
            <h2
              id="story-modal-title"
              className="font-display text-xl font-bold text-[#111827]"
            >
              Compartilhar
            </h2>
            <p className="text-xs text-[#4B5563]">
              Salve ou envie direto para Instagram Stories e WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pré-visualização"
            className="cursor-pointer rounded-md p-1.5 text-sm font-semibold text-[#4B5563] hover:bg-[#F2F4F7] hover:text-[#111827]"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F2F4F7] p-4">
          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {error}
            </p>
          ) : !previewUrl ? (
            <div className="flex aspect-[9/16] w-full max-w-[260px] items-center justify-center rounded-lg border border-[#E4E7EC] bg-[#0F3D2E] text-xs font-medium text-white">
              Gerando imagem para Story...
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={`Pré-visualização do Story: ${title}`}
              className="max-h-[58vh] w-auto rounded-lg border border-[#D0D5DD] shadow-md"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E7EC] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewUrl}
            className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:border-[#9CA3AF] disabled:opacity-50"
          >
            Baixar PNG
          </button>

          {supportsFileShare && (
            <button
              type="button"
              onClick={handleShare}
              disabled={!blob || sharing}
              className="cursor-pointer rounded-md bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14533E] disabled:opacity-50"
            >
              {sharing ? "Abrindo..." : "Compartilhar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
