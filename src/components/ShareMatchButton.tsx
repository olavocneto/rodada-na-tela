"use client";

import { useState } from "react";

export function ShareMatchButton({
  matchTitle,
  competitionName,
}: {
  matchTitle: string;
  competitionName: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = window.location.href;
    const text = `Onde assistir ${matchTitle} (${competitionName}) no Rodada na Tela`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: matchTitle, text, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback ignored when clipboard is unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-hairline bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-[color,background-color,border-color,transform] duration-100 ease-out hover:border-pitch hover:text-pitch active:scale-[0.97]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="h-4 w-4 fill-none stroke-current"
        strokeWidth="1.6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M11 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.7 8.5l2.6 1.5m0-4-2.6 1.5"
        />
      </svg>
      <span>{copied ? "Link copiado" : "Compartilhar partida"}</span>
    </button>
  );
}
