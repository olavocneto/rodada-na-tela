import type { Metadata } from "next";
import {
  AdminInstagramPanel,
  type AdminSocialPublicationRow,
} from "@/components/admin/AdminInstagramPanel";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getScheduleForDate } from "@/lib/data/repository";
import { getBrasiliaDateKey } from "@/lib/domain/schedule";
import {
  buildInstagramPublishPlan,
  isValidDateKeyBrt,
} from "@/lib/instagram/planner";
import { getInstagramConfigStatus } from "@/lib/instagram/supabase-store";
import { SITE_URL } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Instagram",
};

function getSiteHost(): string {
  try {
    return new URL(SITE_URL).host.replace(/^www\./, "");
  } catch {
    return "rodadanatela.com.br";
  }
}

export default async function AdminInstagramPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return null;

  const { date } = await searchParams;
  const dateKeyBrt =
    date && isValidDateKeyBrt(date) ? date : getBrasiliaDateKey();

  const [schedule, publicationsQuery] = await Promise.all([
    getScheduleForDate(dateKeyBrt),
    admin.supabase
      .from("social_publications")
      .select(
        "id, publication_type, date_key_brt, slot_index, status, match_count, slide_count, caption, image_urls, instagram_container_id, instagram_media_id, error_message, created_at, published_at"
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const plan = buildInstagramPublishPlan({
    dateKeyBrt: schedule.dateKeyBrt,
    dateLabelPtBr: schedule.dateLabelPtBr,
    matches: schedule.matches,
    siteHost: getSiteHost(),
  });

  const config = getInstagramConfigStatus();

  const publicationsTableWarning = publicationsQuery.error
    ? `Tabela social_publications ainda não disponível no Supabase (${publicationsQuery.error.message}). Execute "npm run db:migrate" para aplicá-la.`
    : null;

  const publications: AdminSocialPublicationRow[] = (
    publicationsQuery.data ?? []
  ).map((row) => ({
    id: row.id as string,
    publicationType: row.publication_type as "feed" | "story",
    dateKeyBrt: row.date_key_brt as string,
    slotIndex: row.slot_index as number,
    status: row.status as "pending" | "published" | "failed" | "skipped",
    matchCount: row.match_count as number,
    slideCount: row.slide_count as number,
    caption: row.caption as string | null,
    imageUrls: Array.isArray(row.image_urls)
      ? (row.image_urls as string[])
      : [],
    instagramContainerId: row.instagram_container_id as string | null,
    instagramMediaId: row.instagram_media_id as string | null,
    errorMessage: row.error_message as string | null,
    createdAt: row.created_at as string,
    publishedAt: row.published_at as string | null,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
          Instagram
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Preview dos cards de Feed e Stories das partidas do dia, disparo
          manual e histórico da rotina automática (quarta, sábado e domingo).
        </p>
      </div>

      <AdminInstagramPanel
        dateKeyBrt={plan.dateKeyBrt}
        dateLabelPtBr={plan.dateLabelPtBr}
        matchCount={plan.matches.length}
        feedMode={plan.feedMode}
        feedSlideCount={plan.feedSlides.length}
        storySlideCount={plan.storySlides.length}
        caption={plan.caption}
        config={config}
        publications={publications}
        publicationsTableWarning={publicationsTableWarning}
      />
    </div>
  );
}
