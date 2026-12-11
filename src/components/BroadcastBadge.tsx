import Link from "next/link";
import { getChannelForBroadcast } from "@/lib/domain/channels";
import {
  getBroadcastStateLabel,
  getPlatformDisplay,
} from "@/lib/domain/schedule";
import type { Plataforma, Transmissao } from "@/lib/domain/types";

const PLATFORM_STYLES: Record<
  Plataforma,
  { dot: string; iconText: string }
> = {
  youtube: {
    dot: "bg-[#DC2626]",
    iconText: "text-[#DC2626]",
  },
  tv_aberta: {
    dot: "bg-[#15803D]",
    iconText: "text-[#15803D]",
  },
  disney_plus: {
    dot: "bg-[#1D4ED8]",
    iconText: "text-[#1D4ED8]",
  },
  tv_fechada: {
    dot: "bg-[#475569]",
    iconText: "text-[#475569]",
  },
  ppv: {
    dot: "bg-[#C2410C]",
    iconText: "text-[#C2410C]",
  },
  streaming_pago: {
    dot: "bg-[#6D28D9]",
    iconText: "text-[#6D28D9]",
  },
};

export function BroadcastBadge({
  broadcast,
  onDark = false,
}: {
  broadcast: Transmissao | null;
  onDark?: boolean;
}) {
  if (!broadcast || broadcast.status === "unconfirmed") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-sm font-medium ${
          onDark ? "text-amber-200" : "text-gold-ink"
        }`}
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-gold-border"
        />
        <span>{getBroadcastStateLabel("unconfirmed")}</span>
      </span>
    );
  }

  if (broadcast.status === "not_on_supported_platforms") {
    return (
      <span
        className={`inline-flex items-center text-sm ${
          onDark ? "text-on-pitch-muted" : "text-muted"
        }`}
      >
        {getBroadcastStateLabel("not_on_supported_platforms")}
      </span>
    );
  }

  const platform: Plataforma = broadcast.platform ?? "streaming_pago";
  const display = getPlatformDisplay(platform);
  const style = PLATFORM_STYLES[platform];
  const channelLabel = broadcast.channelName || display.name;
  const showSecondaryLabel =
    display.isFree ||
    channelLabel.trim().toLowerCase() !== display.name.trim().toLowerCase();

  const content = (
    <span
      className={`inline-flex items-center gap-1.5 text-sm leading-snug ${
        onDark ? "text-on-pitch" : "text-ink"
      }`}
    >
      {platform === "youtube" ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`h-3.5 w-3.5 shrink-0 fill-current ${
            onDark ? "text-red-400" : style.iconText
          }`}
        >
          <path d="M5.2 3.8v8.4L12.4 8 5.2 3.8z" />
        </svg>
      ) : (
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`}
        />
      )}
      <span className="font-semibold">{channelLabel}</span>
      {showSecondaryLabel && (
        <span
          className={`text-sm font-medium ${
            display.isFree
              ? onDark
                ? "text-emerald-300"
                : "text-[#15803D]"
              : onDark
                ? "text-on-pitch-muted"
                : "text-muted"
          }`}
        >
          ({display.isFree ? "Gratuito" : display.name})
        </span>
      )}
    </span>
  );

  if (broadcast.officialUrl) {
    return (
      <a
        href={broadcast.officialUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center underline-offset-4 hover:underline"
      >
        {content}
      </a>
    );
  }

  const internalChannel = getChannelForBroadcast(broadcast);
  if (internalChannel) {
    return (
      <Link
        href={internalChannel.path}
        className="inline-flex items-center underline-offset-4 hover:underline"
      >
        {content}
      </Link>
    );
  }

  return content;
}

export function BroadcastBadgeList({
  broadcasts,
  onDark = false,
}: {
  broadcasts: Transmissao[];
  onDark?: boolean;
}) {
  const confirmed = broadcasts.filter((b) => b.status === "confirmed");
  if (confirmed.length > 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {confirmed.map((b) => (
          <BroadcastBadge key={b.id} broadcast={b} onDark={onDark} />
        ))}
      </div>
    );
  }

  return <BroadcastBadge broadcast={broadcasts[0] ?? null} onDark={onDark} />;
}
