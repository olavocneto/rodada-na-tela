import type { Metadata } from "next";
import {
  AdminReviewQueue,
  type AdminReviewItem,
} from "@/components/admin/AdminReviewQueue";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { isMatchFinished } from "@/lib/domain/schedule";
import type { SituacaoPartida } from "@/lib/domain/types";

export const metadata: Metadata = {
  title: "Fila de Revisão",
};

export default async function AdminReviewPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const { data } = await admin.supabase
    .from("fixtures")
    .select(
      `
      id,
      slug,
      synced_kickoff_at,
      synced_status,
      effective_kickoff_at,
      effective_status,
      home_team:teams!fixtures_home_team_id_fkey(name),
      away_team:teams!fixtures_away_team_id_fkey(name),
      broadcasts(status, platform, channel_name, source_type, confidence)
    `
    )
    .eq("needs_review", true)
    .neq("effective_status", "finished")
    .order("effective_kickoff_at", { ascending: true });

  const pendingRows = (data ?? []).filter(
    (r) =>
      !isMatchFinished({
        effectiveStatus: r.effective_status as SituacaoPartida,
        effectiveKickoffAt: r.effective_kickoff_at as string,
      })
  );

  const reviewQueue: AdminReviewItem[] = pendingRows.map((r) => {
    const rawBroadcasts =
      (r.broadcasts as unknown as Array<{
        status: string;
        platform: string | null;
        channel_name: string | null;
        source_type: string | null;
        confidence: string | null;
      }> | null) ?? [];
    const broadcastSummary = rawBroadcasts
      .map((b) =>
        b.status === "confirmed"
          ? `${b.channel_name ?? b.platform} (${b.confidence ?? "-"})`
          : `${b.status} (${b.confidence ?? "-"})`
      )
      .join(", ");

    return {
      id: r.id as string,
      homeTeamName:
        (r.home_team as unknown as { name?: string } | null)?.name ?? "Mandante",
      awayTeamName:
        (r.away_team as unknown as { name?: string } | null)?.name ??
        "Visitante",
      syncedKickoffAt: r.synced_kickoff_at as string,
      syncedStatus: r.synced_status as string,
      effectiveKickoffAt: r.effective_kickoff_at as string,
      effectiveStatus: r.effective_status as string,
      broadcastSummary: broadcastSummary || null,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Fila de Revisão ({reviewQueue.length})
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Partidas com divergência entre a correção publicada e a atualização da
          API-Football.
        </p>
      </div>

      <AdminReviewQueue items={reviewQueue} />
    </div>
  );
}
