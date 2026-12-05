import { getBroadcastStateLabel, getPlatformDisplay } from "@/lib/domain/schedule";
import type { Plataforma, Transmissao } from "@/lib/domain/types";

const PLATFORM_STYLES: Record<
  Plataforma,
  { border: string; bg: string; badgeBg: string; text: string }
> = {
  youtube: {
    border: "border-[#FECACA]",
    bg: "bg-[#FEF2F2]",
    badgeBg: "bg-[#C81E1E]",
    text: "text-[#991B1B]",
  },
  tv_aberta: {
    border: "border-[#BBF7D0]",
    bg: "bg-[#F0FDF4]",
    badgeBg: "bg-[#15803D]",
    text: "text-[#166534]",
  },
  disney_plus: {
    border: "border-[#BFDBFE]",
    bg: "bg-[#EFF6FF]",
    badgeBg: "bg-[#0F3A7D]",
    text: "text-[#1E3A8A]",
  },
  tv_fechada: {
    border: "border-[#E5E7EB]",
    bg: "bg-[#F9FAFB]",
    badgeBg: "bg-[#374151]",
    text: "text-[#1F2937]",
  },
  ppv: {
    border: "border-[#FED7AA]",
    bg: "bg-[#FFF7ED]",
    badgeBg: "bg-[#C2410C]",
    text: "text-[#9A3412]",
  },
  streaming_pago: {
    border: "border-[#DDD6FE]",
    bg: "bg-[#F5F3FF]",
    badgeBg: "bg-[#5B21B6]",
    text: "text-[#4C1D95]",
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
        className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium ${
          onDark
            ? "bg-white/10 text-amber-200"
            : "border border-amber-200 bg-amber-50 text-amber-800"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        {getBroadcastStateLabel("unconfirmed")}
      </span>
    );
  }

  if (broadcast.status === "not_on_supported_platforms") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium ${
          onDark
            ? "bg-white/10 text-white/80"
            : "border border-[#E4E7EC] bg-[#F2F4F7] text-[#4B5563]"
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

  return (
    <span
      className={`inline-flex items-center overflow-hidden rounded border ${style.border} ${style.bg} text-xs`}
    >
      <span
        className={`inline-flex items-center gap-1 ${style.badgeBg} px-2 py-0.5 font-semibold text-white`}
      >
        {platform === "youtube" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-3 w-3 fill-current"
          >
            <path d="M5.5 4.2v7.6L12 8 5.5 4.2z" />
          </svg>
        )}
        {channelLabel}
      </span>
      <span className={`px-2 py-0.5 font-medium ${style.text}`}>
        {display.isFree ? "Gratuito" : display.name}
      </span>
    </span>
  );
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
      <>
        {confirmed.map((b) => (
          <BroadcastBadge key={b.id} broadcast={b} onDark={onDark} />
        ))}
      </>
    );
  }

  return <BroadcastBadge broadcast={broadcasts[0] ?? null} onDark={onDark} />;
}
