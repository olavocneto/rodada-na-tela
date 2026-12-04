import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";
import type { Plataforma } from "@/lib/domain/types";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: {
    competitionId?: string;
    isActive?: boolean;
    defaultPlatform?: Plataforma | null;
    defaultChannelName?: string | null;
    defaultOfficialUrl?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  if (!body.competitionId) {
    return NextResponse.json(
      { error: "Informe competitionId." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin.supabase
    .from("competitions")
    .update({
      ...(typeof body.isActive === "boolean" ? { is_active: body.isActive } : {}),
      ...(body.defaultPlatform !== undefined
        ? { default_platform: body.defaultPlatform }
        : {}),
      ...(body.defaultChannelName !== undefined
        ? { default_channel_name: body.defaultChannelName?.trim() || null }
        : {}),
      ...(body.defaultOfficialUrl !== undefined
        ? { default_official_url: body.defaultOfficialUrl?.trim() || null }
        : {}),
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
