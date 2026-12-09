import type { Metadata } from "next";
import {
  AdminSyncPanel,
  type AdminSyncRunRow,
} from "@/components/admin/AdminSyncPanel";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";

export const metadata: Metadata = {
  title: "Sincronização",
};

export default async function AdminSyncPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const { data } = await admin.supabase
    .from("sync_runs")
    .select(
      "id, job_name, status, requests_used, fixtures_upserted, changes_detected, error_message, started_at"
    )
    .order("started_at", { ascending: false })
    .limit(30);

  const syncRuns: AdminSyncRunRow[] = (data ?? []).map((r) => ({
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Sincronização
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Disparo manual dos jobs de atualização e histórico recente de
          execuções.
        </p>
      </div>

      <AdminSyncPanel syncRuns={syncRuns} />
    </div>
  );
}
