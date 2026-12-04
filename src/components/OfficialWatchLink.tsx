"use client";

import { trackClientEvent } from "@/lib/analytics/client";
import type { Plataforma } from "@/lib/domain/types";

export function OfficialWatchLink({
  href,
  fixtureId,
  platform,
  placement,
  label,
  className,
}: {
  href: string;
  fixtureId: string;
  platform: Plataforma | null;
  placement: "hero" | "card" | "detail";
  label: string;
  className: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        trackClientEvent("watch_clicked", {
          fixtureId,
          properties: { platform, placement },
        })
      }
      className={`inline-flex items-center gap-1.5 ${className}`}
    >
      <span>{label}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 fill-current opacity-80"
      >
        <path d="M9.5 2.5h4v4h-1.5V5.06L6.78 10.28l-1.06-1.06L10.94 4H9.5V2.5zM3.5 4.5h4v1.5H5v6h6V9.5h1.5v4h-9v-9z" />
      </svg>
    </a>
  );
}
