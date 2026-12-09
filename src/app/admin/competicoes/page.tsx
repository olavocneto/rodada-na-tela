import type { Metadata } from "next";
import {
  AdminCompetitionsList,
  type AdminCompetitionRow,
} from "@/components/admin/AdminCompetitionsList";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";

export const metadata: Metadata = {
  title: "Competições",
};

export default async function AdminCompetitionsPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const { data } = await admin.supabase
    .from("competitions")
    .select("id, name, short_name, slug, country, is_active")
    .order("display_order", { ascending: true });

  const competitions: AdminCompetitionRow[] = (data ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    shortName: c.short_name as string,
    slug: c.slug as string,
    country: c.country as string,
    isActive: Boolean(c.is_active),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Competições ({competitions.length})
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Ative ou desative as ligas acompanhadas na agenda pública e nas
          sincronizações.
        </p>
      </div>

      <AdminCompetitionsList competitions={competitions} />
    </div>
  );
}
