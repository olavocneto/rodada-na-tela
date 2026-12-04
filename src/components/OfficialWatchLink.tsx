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
      className={className}
    >
      {label}
    </a>
  );
}
