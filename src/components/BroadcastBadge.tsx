import { getBroadcastStateLabel, getPlatformDisplay } from "@/lib/domain/schedule";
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
    dot: "bg-[#16A34A]",
    iconText: "text-[#16A34A]",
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
    dot: "bg-[#EA580C]",
    iconText: "text-[#EA580C]",
  },
  streaming_pago: {
    dot: "bg-[#7C3AED]",
    iconText: "text-[#7C3AED]",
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
  const showSecondaryLabel =
    display.isFree ||
    channelLabel.trim().toLowerCase() !== display.name.trim().toLowerCase();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs leading-5 ${
        onDark
          ? "border-white/15 bg-white/10 text-white/90"
          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
      }`}
    >
      {platform === "youtube" ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`h-3 w-3 shrink-0 fill-current ${
            onDark ? "text-red-400" : style.iconText
          }`}
        >
          <path d="M5.5 4.2v7.6L12 8 5.5 4.2z" />
        </svg>
      ) : (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`}
        />
      )}
      <span className="font-medium">{channelLabel}</span>
      {showSecondaryLabel && (
        <>
          <span
            aria-hidden="true"
            className={onDark ? "text-white/30" : "text-[#CBD5E1]"}
          >
            |
          </span>
          <span
            className={`text-[11px] font-medium ${
              display.isFree
                ? onDark
                  ? "text-emerald-300"
                  : "text-[#15803D]"
                : onDark
                  ? "text-white/70"
                  : "text-[#64748B]"
            }`}
          >
            {display.isFree ? "Gratuito" : display.name}
          </span>
        </>
      )}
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
