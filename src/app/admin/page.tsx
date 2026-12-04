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
import type { Plataforma } from "@/lib/domain/types";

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

  const [fixtures, compsRes, runsRes] = await Promise.all([
    getUpcomingSchedule(7),
    admin.supabase
      .from("competitions")
      .select(
        "id, name, slug, is_active, default_platform, default_channel_name, default_official_url"
      )
      .order("display_order", { ascending: true }),
    admin.supabase
      .from("sync_runs")
      .select(
        "id, job_name, status, requests_used, fixtures_upserted, changes_detected, error_message, started_at"
      )
      .order("started_at", { ascending: false })
      .limit(10),
  ]);

  const competitions: AdminCompetitionRow[] = (compsRes.data ?? []).map(
    (c) => ({
      id: c.id as string,
      name: c.name as string,
      slug: c.slug as string,
      isActive: Boolean(c.is_active),
      defaultPlatform: c.default_platform as Plataforma | null,
      defaultChannelName: c.default_channel_name as string | null,
      defaultOfficialUrl: c.default_official_url as string | null,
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
      competitions={competitions}
      syncRuns={syncRuns}
    />
  );
}

export default function AdminPage() {
  return (
    <SiteShell>
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">
          Área Administrativa
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Curadoria de transmissões, correções manuais auditadas e revisão de
          divergências.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="py-12 text-sm text-zinc-400">
            Verificando sessão administrativa...
          </div>
        }
      >
        <AdminGate />
      </Suspense>
    </SiteShell>
  );
}
