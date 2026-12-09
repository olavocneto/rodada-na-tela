import {
  formatDurationMinutes,
  type MarathonItem,
  type MarathonMode,
} from "./domain/marathon";
import {
  buildStoryDateSubtitle,
  formatStoryChannelLabel,
  getMarathonModeTitle,
  MAX_STORY_MATCHES,
  STORY_HEIGHT,
  STORY_WIDTH,
} from "./domain/marathon-story";
import {
  formatLocalShortDate,
  formatLocalTime,
  getPrimaryBroadcast,
} from "./domain/schedule";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function resolveFonts(): { display: string; sans: string } {
  const bodyStyle = window.getComputedStyle(document.body);
  const sans = bodyStyle.fontFamily || '"DM Sans", system-ui, sans-serif';
  const rootStyle = window.getComputedStyle(document.documentElement);
  const displayVar = rootStyle.getPropertyValue("--font-display").trim();
  const display = displayVar || `"Barlow Condensed", ${sans}`;
  return { display, sans };
}

export async function renderMarathonStoryBlob({
  sequence,
  mode,
}: {
  sequence: MarathonItem[];
  mode: MarathonMode;
}): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = STORY_WIDTH;
  canvas.height = STORY_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Contexto Canvas 2D indisponível neste navegador.");
  }

  const fonts = resolveFonts();

  // 1. Background gradient (brand forest green)
  const bg = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
  bg.addColorStop(0, "#09291E");
  bg.addColorStop(0.5, "#0F3D2E");
  bg.addColorStop(1, "#061B14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  // Subtle top radial glow
  const glow = ctx.createRadialGradient(
    STORY_WIDTH * 0.5,
    180,
    40,
    STORY_WIDTH * 0.5,
    240,
    700
  );
  glow.addColorStop(0, "rgba(22, 163, 74, 0.22)");
  glow.addColorStop(1, "rgba(15, 61, 46, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STORY_WIDTH, 940);

  // Subtle pitch-line geometric accents
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(STORY_WIDTH * 0.85, 260, 220, 0, Math.PI * 2);
  ctx.stroke();

  const padX = 72;
  const contentWidth = STORY_WIDTH - padX * 2;
  const topSafeY = 200;
  const bottomSafeY = STORY_HEIGHT - 170;

  // 2. Brand header pill
  drawRoundedRect(ctx, padX, topSafeY, 54, 54, 12);
  ctx.fillStyle = "#16A34A";
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 32px ${fonts.display}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText("R", padX + 27, topSafeY + 28);

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = `700 24px ${fonts.sans}`;
  ctx.fillText("RODADA NA TELA", padX + 72, topSafeY + 28);

  // 3. Title & subtitle
  const titleY = topSafeY + 122;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 84px ${fonts.display}`;
  ctx.fillText(getMarathonModeTitle(mode), padX, titleY);

  const subtitle = buildStoryDateSubtitle(
    sequence.map((item) => item.match)
  ).toUpperCase();
  ctx.fillStyle = "#A7F3D0";
  ctx.font = `600 26px ${fonts.sans}`;
  ctx.fillText(subtitle, padX, titleY + 60);

  // 4. Match cards area
  const listTopY = titleY + 115;
  const listBottomY = bottomSafeY - 95;
  const availableHeight = listBottomY - listTopY;

  const hasOverflow = sequence.length > MAX_STORY_MATCHES;
  const visibleItems = hasOverflow
    ? sequence.slice(0, MAX_STORY_MATCHES - 1)
    : sequence;
  const overflowCount = sequence.length - visibleItems.length;

  const showTransitionPills = visibleItems.length <= 5;
  const overflowPillHeight = hasOverflow ? 64 : 0;
  const getGapForIndex = (index: number) => {
    if (index === 0) return 0;
    const transition = visibleItems[index]?.transitionFromPrevious;
    if (showTransitionPills && transition?.type === "gap") return 42;
    return 20;
  };
  const totalTransitionsHeight = visibleItems.reduce(
    (sum, _item, index) => sum + getGapForIndex(index),
    0
  );
  const cardsBudgetHeight =
    availableHeight -
    overflowPillHeight -
    (hasOverflow ? 20 : 0) -
    totalTransitionsHeight;

  const cardHeight = Math.min(
    206,
    Math.max(154, Math.floor(cardsBudgetHeight / visibleItems.length))
  );

  let cursorY = listTopY;

  visibleItems.forEach((item, index) => {
    const { match, transitionFromPrevious } = item;

    if (index > 0) {
      const gapHeight = getGapForIndex(index);
      if (showTransitionPills && transitionFromPrevious?.type === "gap") {
        const pillText = `Janela livre de ${formatDurationMinutes(transitionFromPrevious.minutes)}`;

        ctx.font = `600 20px ${fonts.sans}`;
        const pillW = Math.min(contentWidth, ctx.measureText(pillText).width + 36);
        const pillY = cursorY + 6;
        drawRoundedRect(ctx, padX + 20, pillY, pillW, 30, 15);
        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.fill();

        ctx.fillStyle = "#D1FAE5";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, padX + 38, pillY + 15);
      }
      cursorY += gapHeight;
    }

    // Card background
    drawRoundedRect(ctx, padX, cursorY, contentWidth, cardHeight, 22);
    ctx.fillStyle = "rgba(255, 255, 255, 0.97)";
    ctx.fill();

    // Left accent bar
    const primaryBroadcast = getPrimaryBroadcast(match.broadcasts);
    const channel = formatStoryChannelLabel(primaryBroadcast);

    drawRoundedRect(ctx, padX, cursorY, 12, cardHeight, 6);
    ctx.fillStyle = channel.isFree ? "#16A34A" : "#D97706";
    ctx.fill();

    const innerX = padX + 36;
    const innerWidth = contentWidth - 64;

    // Row 1: Date, Time & Competition
    const dateStr = formatLocalShortDate(match.effectiveKickoffAt);
    const timeStr = formatLocalTime(match.effectiveKickoffAt);
    const metaY = cursorY + 34;

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0F3D2E";
    ctx.font = `700 28px ${fonts.display}`;
    const timeLabel = `${dateStr} · ${timeStr}`;
    ctx.fillText(timeLabel, innerX, metaY);

    const timeWidth = ctx.measureText(timeLabel).width;
    ctx.fillStyle = "#6B7280";
    ctx.font = `500 24px ${fonts.sans}`;
    const compText = truncateText(
      ctx,
      `·  ${match.competition.shortName}`,
      innerWidth - timeWidth - 12
    );
    ctx.fillText(compText, innerX + timeWidth + 12, metaY);

    // Row 2: Matchup
    const matchupY = cursorY + Math.round(cardHeight * 0.52);
    ctx.fillStyle = "#0B1320";
    ctx.font = `800 40px ${fonts.display}`;
    const matchup = truncateText(
      ctx,
      `${match.homeTeam.name}  x  ${match.awayTeam.name}`,
      innerWidth
    );
    ctx.fillText(matchup, innerX, matchupY);

    // Row 3: Channel pill
    const badgeY = cursorY + cardHeight - 52;
    ctx.font = `600 22px ${fonts.sans}`;
    const channelText = truncateText(ctx, channel.text, innerWidth - 40);
    const badgeW = Math.min(innerWidth, ctx.measureText(channelText).width + 32);

    drawRoundedRect(ctx, innerX, badgeY, badgeW, 36, 10);
    ctx.fillStyle = channel.isFree
      ? "#DCFCE7"
      : channel.isConfirmed
        ? "#F1F5F9"
        : "#FEF3C7";
    ctx.fill();

    ctx.fillStyle = channel.isFree
      ? "#15803D"
      : channel.isConfirmed
        ? "#334155"
        : "#92400E";
    ctx.fillText(channelText, innerX + 16, badgeY + 18);

    cursorY += cardHeight;
  });

  if (hasOverflow) {
    cursorY += 20;
    drawRoundedRect(ctx, padX, cursorY, contentWidth, overflowPillHeight, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 26px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `+ ${overflowCount} ${overflowCount === 1 ? "partida" : "partidas"} na sua maratona`,
      STORY_WIDTH / 2,
      cursorY + overflowPillHeight / 2
    );
    ctx.textAlign = "left";
  }

  // 5. Footer
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, bottomSafeY - 56);
  ctx.lineTo(STORY_WIDTH - padX, bottomSafeY - 56);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 28px ${fonts.sans}`;
  ctx.textBaseline = "middle";
  ctx.fillText("rodadanatela.com.br", padX, bottomSafeY - 14);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Falha ao gerar imagem PNG."));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}
