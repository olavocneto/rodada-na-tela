import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AdminDashboard,
  type AdminCompetitionRow,
  type AdminSyncRunRow,
} from "@/components/AdminDashboard";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { SiteShell } from "@/components/SiteShell";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getUpcomingSchedule } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Administração — Rodada na Tela",
  robots: {
    index: false,
    follow: false,
  },
};

async function AdminGate() {
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    return <AdminLoginForm />;
  }

  const [fixtures, reviewRes, compsRes, runsRes] = await Promise.all([
    getUpcomingSchedule(7, new Date(), { includeNoBrazilBroadcast: true }),
    admin.supabase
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
      .order("effective_kickoff_at", { ascending: true }),
    admin.supabase
      .from("competitions")
      .select("id, name, slug, is_active")
      .order("display_order", { ascending: true }),
    admin.supabase
      .from("sync_runs")
      .select(
        "id, job_name, status, requests_used, fixtures_upserted, changes_detected, error_message, started_at"
      )
      .order("started_at", { ascending: false })
      .limit(10),
  ]);

  const reviewQueue = (reviewRes.data ?? []).map((r) => {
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
        ((r.home_team as unknown as { name?: string } | null)?.name ?? "Mandante"),
      awayTeamName:
        ((r.away_team as unknown as { name?: string } | null)?.name ?? "Visitante"),
      syncedKickoffAt: r.synced_kickoff_at as string,
      syncedStatus: r.synced_status as string,
      effectiveKickoffAt: r.effective_kickoff_at as string,
      effectiveStatus: r.effective_status as string,
      broadcastSummary: broadcastSummary || null,
    };
  });

  const competitions: AdminCompetitionRow[] = (compsRes.data ?? []).map(
    (c) => ({
      id: c.id as string,
      name: c.name as string,
      slug: c.slug as string,
      isActive: Boolean(c.is_active),
    })
  );

  const syncRuns: AdminSyncRunRow[] = (runsRes.data ?? []).map((r) => ({
    id: r.id as string,
    jobName: r.job_name as string,
    status: r.status as string,
    requestsUsed: r.requests_used as number,
    fixturesUpserted: r.fixtures_upserted as number,
    changesDetected: r.changes_detected as number,
    errorMessage: r.error_message as string | null,
    startedAt: r.started_at as string,
  }));

  return (
    <AdminDashboard
      adminEmail={admin.email}
      fixtures={fixtures}
      reviewQueue={reviewQueue}
      competitions={competitions}
      syncRuns={syncRuns}
    />
  );
}

export default function AdminPage() {
  return (
    <SiteShell>
      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827]">
          Área Administrativa
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Curadoria de transmissões, correções manuais auditadas e revisão de
          divergências.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="py-12 text-sm text-[#4B5563]">
            Verificando sessão administrativa...
          </div>
        }
      >
        <AdminGate />
      </Suspense>
    </SiteShell>
  );
}
