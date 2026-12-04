import {
  getBroadcastStateLabel,
  getPlatformDisplay,
} from "@/lib/domain/schedule";
import type { Transmissao } from "@/lib/domain/types";

export function BroadcastBadge({ broadcast }: { broadcast: Transmissao | null }) {
  if (!broadcast || broadcast.status === "unconfirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        {getBroadcastStateLabel("unconfirmed")}
      </span>
    );
  }

  if (broadcast.status === "not_on_supported_platforms") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-300">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
        {getBroadcastStateLabel("not_on_supported_platforms")}
      </span>
    );
  }

  const platform = broadcast.platform
    ? getPlatformDisplay(broadcast.platform)
    : null;

  if (platform?.isFree) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
        {platform.fullLabel}
        {broadcast.channelName ? ` · ${broadcast.channelName}` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
      {platform ? platform.fullLabel : getBroadcastStateLabel("confirmed")}
      {broadcast.channelName ? ` · ${broadcast.channelName}` : ""}
    </span>
  );
}
