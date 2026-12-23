import { revalidatePath, revalidateTag } from "next/cache";
import { CHANNELS } from "../domain/channels";

export function invalidateScheduleCaches(params?: {
  competitionSlug?: string | null;
  matchSlug?: string | null;
  teamSlugs?: string[];
}) {
  revalidateTag("schedule", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/jogos-de-amanha");
  revalidatePath("/jogos-do-fim-de-semana");
  for (const channel of CHANNELS) {
    revalidatePath(channel.path);
  }
  revalidatePath("/minha-maratona");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");

  if (params?.competitionSlug) {
    revalidatePath(`/competicoes/${params.competitionSlug}`);
  }
  if (params?.matchSlug) {
    revalidatePath(`/jogos/${params.matchSlug}`);
  }
  if (params?.teamSlugs) {
    for (const slug of params.teamSlugs) {
      if (slug) revalidatePath(`/times/${slug}`);
    }
  }
}
