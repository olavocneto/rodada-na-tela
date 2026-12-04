import { revalidatePath } from "next/cache";

export function invalidateScheduleCaches(params?: {
  competitionSlug?: string | null;
  matchSlug?: string | null;
}) {
  revalidatePath("/");
  revalidatePath("/jogos-de-amanha");
  revalidatePath("/jogos-do-fim-de-semana");
  revalidatePath("/jogos-no-youtube");
  revalidatePath("/jogos-na-disney-plus");
  revalidatePath("/minha-maratona");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");

  if (params?.competitionSlug) {
    revalidatePath(`/competicoes/${params.competitionSlug}`);
  }
  if (params?.matchSlug) {
    revalidatePath(`/jogos/${params.matchSlug}`);
  }
}
