import type { Metadata } from "next";
import { AdminFixturesPanel } from "@/components/admin/AdminFixturesPanel";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getUpcomingSchedule } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Partidas",
};

export default async function AdminFixturesPage({
  searchParams,
}: {
  searchParams: Promise<{ fixtureId?: string }>;
}) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const [{ fixtureId }, fixtures] = await Promise.all([
    searchParams,
    getUpcomingSchedule(7, new Date(), { includeNoBrazilBroadcast: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Partidas ({fixtures.length})
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Agenda dos próximos 7 dias com busca, filtros e correção manual
          auditada.
        </p>
      </div>

      <AdminFixturesPanel fixtures={fixtures} initialFixtureId={fixtureId} />
    </div>
  );
}
