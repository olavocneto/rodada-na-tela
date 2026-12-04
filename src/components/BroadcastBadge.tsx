import { getBroadcastStateLabel } from "@/lib/domain/schedule";
import type { Transmissao } from "@/lib/domain/types";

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

  const isYoutube = broadcast.platform === "youtube";

  if (isYoutube) {
    return (
      <span className="inline-flex items-center overflow-hidden rounded border border-[#FECACA] bg-[#FEF2F2] text-xs">
        <span className="inline-flex items-center gap-1 bg-[#C81E1E] px-2 py-0.5 font-semibold text-white">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="h-3 w-3 fill-current"
          >
            <path d="M5.5 4.2v7.6L12 8 5.5 4.2z" />
          </svg>
          YouTube
        </span>
        <span className="px-2 py-0.5 font-medium text-[#991B1B]">
          Gratuito
          {broadcast.channelName ? ` (${broadcast.channelName})` : ""}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center overflow-hidden rounded border border-[#BFDBFE] bg-[#EFF6FF] text-xs">
      <span className="bg-[#0F3A7D] px-2 py-0.5 font-semibold text-white">
        Disney+
      </span>
      <span className="px-2 py-0.5 font-medium text-[#1E3A8A]">
        Requer assinatura
        {broadcast.channelName ? ` (${broadcast.channelName})` : ""}
      </span>
    </span>
  );
}
