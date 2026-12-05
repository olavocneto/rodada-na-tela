import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: {
    competitionId?: string;
    isActive?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  if (!body.competitionId || typeof body.isActive !== "boolean") {
    return NextResponse.json(
      { error: "Informe competitionId e isActive." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin.supabase
    .from("competitions")
    .update({
      is_active: body.isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", body.competitionId)
    .select("slug")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateScheduleCaches({ competitionSlug: updated?.slug as string });
  return NextResponse.json({ ok: true });
}
