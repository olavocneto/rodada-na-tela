import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { getScheduleForDate } from "@/lib/data/repository";
import { getBrasiliaDateKey } from "@/lib/domain/schedule";
import {
  buildInstagramPublishPlan,
  isValidDateKeyBrt,
} from "@/lib/instagram/planner";
import { renderInstagramSlideJpeg } from "@/lib/instagram/render";
import { SITE_URL } from "@/lib/seo/metadata";

function getSiteHost(): string {
  try {
    return new URL(SITE_URL).host.replace(/^www\./, "");
  } catch {
    return "rodadanatela.com.br";
  }
}

export async function GET(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type") ?? "feed";
  const slideParam = searchParams.get("slide") ?? "0";
  const dateParam = searchParams.get("date");

  if (typeParam !== "feed" && typeParam !== "story") {
    return NextResponse.json(
      { error: "Parâmetro type inválido. Use 'feed' ou 'story'." },
      { status: 400 }
    );
  }

  const slideIndex = Number.parseInt(slideParam, 10);
  if (!Number.isInteger(slideIndex) || slideIndex < 0) {
    return NextResponse.json(
      { error: "Parâmetro slide inválido." },
      { status: 400 }
    );
  }

  const dateKeyBrt = dateParam ?? getBrasiliaDateKey();
  if (!isValidDateKeyBrt(dateKeyBrt)) {
    return NextResponse.json(
      { error: "Parâmetro date inválido. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const schedule = await getScheduleForDate(dateKeyBrt);
  const plan = buildInstagramPublishPlan({
    dateKeyBrt: schedule.dateKeyBrt,
    dateLabelPtBr: schedule.dateLabelPtBr,
    matches: schedule.matches,
    siteHost: getSiteHost(),
  });

  const slides = typeParam === "story" ? plan.storySlides : plan.feedSlides;
  const slide = slides[slideIndex];

  if (!slide) {
    return NextResponse.json(
      {
        error:
          "Slide não encontrado para a data selecionada (sem partidas confirmadas ou índice fora do intervalo).",
      },
      { status: 404 }
    );
  }

  const jpegBuffer = await renderInstagramSlideJpeg(slide, {
    siteHost: getSiteHost(),
  });

  return new Response(new Uint8Array(jpegBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "Content-Length": String(jpegBuffer.byteLength),
    },
  });
}
