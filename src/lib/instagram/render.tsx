import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import {
  FEED_HEIGHT,
  FEED_WIDTH,
  type InstagramSlide,
  type InstagramSlideMatch,
  STORY_HEIGHT,
  STORY_WIDTH,
} from "./planner";

interface LoadedFont {
  name: string;
  data: ArrayBuffer;
  weight: 500 | 600 | 700 | 800;
  style: "normal";
}

let cachedFontsPromise: Promise<LoadedFont[]> | null = null;

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return copy.buffer;
}

function loadInstagramFonts(): Promise<LoadedFont[]> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      readFile(new URL("./fonts/BarlowCondensed-Bold.ttf", import.meta.url)),
      readFile(
        new URL("./fonts/BarlowCondensed-ExtraBold.ttf", import.meta.url)
      ),
      readFile(new URL("./fonts/DMSans-Medium.ttf", import.meta.url)),
      readFile(new URL("./fonts/DMSans-SemiBold.ttf", import.meta.url)),
      readFile(new URL("./fonts/DMSans-Bold.ttf", import.meta.url)),
    ]).then(([barlow700, barlow800, dm500, dm600, dm700]) => [
      {
        name: "Barlow Condensed",
        data: toArrayBuffer(barlow700),
        weight: 700,
        style: "normal",
      },
      {
        name: "Barlow Condensed",
        data: toArrayBuffer(barlow800),
        weight: 800,
        style: "normal",
      },
      {
        name: "DM Sans",
        data: toArrayBuffer(dm500),
        weight: 500,
        style: "normal",
      },
      {
        name: "DM Sans",
        data: toArrayBuffer(dm600),
        weight: 600,
        style: "normal",
      },
      {
        name: "DM Sans",
        data: toArrayBuffer(dm700),
        weight: 700,
        style: "normal",
      },
    ]);
  }
  return cachedFontsPromise;
}

function truncateLabel(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function MatchCard({
  match,
  isStory,
}: {
  match: InstagramSlideMatch;
  isStory: boolean;
}) {
  const cardHeight = isStory ? 174 : 158;
  const matchupText = truncateLabel(
    `${match.homeTeamName}  x  ${match.awayTeamName}`,
    52
  );
  const compText = truncateLabel(match.competitionShortName, 36);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        width: "100%",
        height: cardHeight,
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        overflow: "hidden",
        boxShadow: "0 10px 28px rgba(3, 18, 12, 0.28)",
      }}
    >
      {/* Left accent stripe */}
      <div
        style={{
          display: "flex",
          width: 12,
          height: "100%",
          backgroundColor: match.hasFreeBroadcast ? "#16A34A" : "#D97706",
          flexShrink: 0,
        }}
      />

      {/* Card content */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flex: 1,
          paddingTop: isStory ? 18 : 15,
          paddingBottom: isStory ? 18 : 15,
          paddingLeft: 26,
          paddingRight: 26,
        }}
      >
        {/* Row 1: Time + Competition */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#082E22",
                color: "#FFFFFF",
                fontFamily: "Barlow Condensed",
                fontWeight: 800,
                fontSize: isStory ? 28 : 26,
                letterSpacing: "0.02em",
                paddingTop: 3,
                paddingBottom: 3,
                paddingLeft: 12,
                paddingRight: 12,
                borderRadius: 8,
              }}
            >
              {match.kickoffTimeBrt}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "DM Sans",
                fontWeight: 600,
                fontSize: isStory ? 22 : 20,
                color: "#475852",
              }}
            >
              {compText}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontFamily: "DM Sans",
              fontWeight: 600,
              fontSize: 16,
              color: "#6B7280",
              letterSpacing: "0.06em",
            }}
          >
            BRT
          </div>
        </div>

        {/* Row 2: Matchup */}
        <div
          style={{
            display: "flex",
            fontFamily: "Barlow Condensed",
            fontWeight: 800,
            fontSize: isStory ? 40 : 37,
            color: "#0D1714",
            letterSpacing: "-0.01em",
            lineHeight: 1.05,
          }}
        >
          {matchupText}
        </div>

        {/* Row 3: Broadcast pills */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            flexWrap: "nowrap",
            overflow: "hidden",
          }}
        >
          {match.broadcasts.map((broadcast, idx) => (
            <div
              key={`${match.id}-b-${idx}`}
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: broadcast.isFree ? "#DCFCE7" : "#F1F5F9",
                color: broadcast.isFree ? "#15803D" : "#334155",
                fontFamily: "DM Sans",
                fontWeight: 700,
                fontSize: isStory ? 20 : 19,
                paddingTop: 5,
                paddingBottom: 5,
                paddingLeft: 12,
                paddingRight: 14,
                borderRadius: 9,
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: 9,
                  height: 9,
                  borderRadius: 999,
                  backgroundColor: broadcast.dotColor,
                  flexShrink: 0,
                }}
              />
              <span>{truncateLabel(broadcast.label, 24)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SlideCanvas({
  slide,
  siteHost,
}: {
  slide: InstagramSlide;
  siteHost: string;
}) {
  const isStory = slide.variant === "story";
  const width = isStory ? STORY_WIDTH : FEED_WIDTH;
  const height = isStory ? STORY_HEIGHT : FEED_HEIGHT;

  const padX = 64;
  const padTop = isStory ? 190 : 54;
  const padBottom = isStory ? 180 : 50;

  const countLabel =
    slide.totalMatches === 1 ? "1 PARTIDA" : `${slide.totalMatches} PARTIDAS`;
  const subtitle = `${slide.dateLabelPtBr.toUpperCase()} · ${countLabel}`;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width,
        height,
        background:
          "linear-gradient(180deg, #07261C 0%, #0F3D2E 48%, #051D15 100%)",
        paddingLeft: padX,
        paddingRight: padX,
        paddingTop: padTop,
        paddingBottom: padBottom,
        position: "relative",
        fontFamily: "DM Sans",
      }}
    >
      {/* Subtle geometric pitch circle accent */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: isStory ? 110 : -90,
          right: -120,
          width: 440,
          height: 440,
          borderRadius: 999,
          border: "2px solid rgba(255, 255, 255, 0.06)",
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          bottom: isStory ? 140 : -140,
          left: -140,
          width: 380,
          height: 380,
          borderRadius: 999,
          border: "2px solid rgba(22, 163, 74, 0.12)",
        }}
      />

      {/* Top section: Brand + Headline */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
        }}
      >
        {/* Brand row */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            marginBottom: isStory ? 28 : 20,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: "#16A34A",
                color: "#FFFFFF",
                fontFamily: "Barlow Condensed",
                fontWeight: 800,
                fontSize: 30,
              }}
            >
              R
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "DM Sans",
                fontWeight: 700,
                fontSize: 22,
                letterSpacing: "0.08em",
                color: "rgba(255, 255, 255, 0.92)",
              }}
            >
              RODADA NA TELA
            </div>
          </div>

          {slide.totalSlides > 1 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(255, 255, 255, 0.14)",
                border: "1px solid rgba(255, 255, 255, 0.22)",
                color: "#ECFDF5",
                fontFamily: "DM Sans",
                fontWeight: 700,
                fontSize: 20,
                paddingTop: 7,
                paddingBottom: 7,
                paddingLeft: 18,
                paddingRight: 18,
                borderRadius: 999,
              }}
            >
              {isStory
                ? `PARTE ${slide.slideIndex + 1} DE ${slide.totalSlides}`
                : `${slide.slideIndex + 1} / ${slide.totalSlides}`}
            </div>
          )}
        </div>

        {/* Title */}
        <div
          style={{
            display: "flex",
            fontFamily: "Barlow Condensed",
            fontWeight: 800,
            fontSize: isStory ? 84 : 76,
            lineHeight: 0.94,
            letterSpacing: "-0.02em",
            color: "#FFFFFF",
          }}
        >
          JOGOS DE HOJE
        </div>

        {/* Subtitle */}
        <div
          style={{
            display: "flex",
            fontFamily: "DM Sans",
            fontWeight: 600,
            fontSize: isStory ? 24 : 22,
            letterSpacing: "0.04em",
            color: "#A7F3D0",
            marginTop: 12,
          }}
        >
          {truncateLabel(subtitle, 54)}
        </div>
      </div>

      {/* Middle section: Match cards */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          flex: 1,
          gap: isStory ? 18 : 15,
          marginTop: isStory ? 34 : 26,
          marginBottom: isStory ? 28 : 22,
        }}
      >
        {slide.matches.map((match) => (
          <MatchCard key={match.id} match={match} isStory={isStory} />
        ))}

        {slide.overflowCount > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              height: 60,
              borderRadius: 16,
              backgroundColor: "rgba(255, 255, 255, 0.14)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              color: "#FFFFFF",
              fontFamily: "DM Sans",
              fontWeight: 700,
              fontSize: 22,
            }}
          >
            {`+ ${slide.overflowCount} ${slide.overflowCount === 1 ? "partida" : "partidas"} em ${siteHost}`}
          </div>
        )}
      </div>

      {/* Bottom section: Footer */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          gap: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: 2,
            backgroundColor: "rgba(255, 255, 255, 0.18)",
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "DM Sans",
                fontWeight: 700,
                fontSize: 25,
                color: "#FFFFFF",
              }}
            >
              {siteHost}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "DM Sans",
                fontWeight: 500,
                fontSize: 20,
                color: "#B6CBC3",
              }}
            >
              · Horários de Brasília
            </div>
          </div>

          {slide.totalSlides > 1 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              {Array.from({ length: slide.totalSlides }).map((_, idx) => (
                <div
                  key={`dot-${idx}`}
                  style={{
                    display: "flex",
                    width: idx === slide.slideIndex ? 26 : 9,
                    height: 9,
                    borderRadius: 999,
                    backgroundColor:
                      idx === slide.slideIndex
                        ? "#16A34A"
                        : "rgba(255, 255, 255, 0.3)",
                  }}
                />
              ))}
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                fontFamily: "DM Sans",
                fontWeight: 600,
                fontSize: 19,
                color: "#A7F3D0",
              }}
            >
              Onde assistir ao vivo
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export async function renderInstagramSlidePng(
  slide: InstagramSlide,
  options?: { siteHost?: string }
): Promise<Buffer> {
  const fonts = await loadInstagramFonts();
  const width = slide.variant === "story" ? STORY_WIDTH : FEED_WIDTH;
  const height = slide.variant === "story" ? STORY_HEIGHT : FEED_HEIGHT;

  const response = new ImageResponse(
    <SlideCanvas
      slide={slide}
      siteHost={options?.siteHost ?? "rodadanatela.com.br"}
    />,
    {
      width,
      height,
      fonts,
    }
  );

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Renders an Instagram slide directly to sRGB JPEG (strictly required by the
 * Instagram Graph API for Feed posts and Carousels, and accepted for Stories).
 */
export async function renderInstagramSlideJpeg(
  slide: InstagramSlide,
  options?: { siteHost?: string; quality?: number }
): Promise<Buffer> {
  const pngBuffer = await renderInstagramSlidePng(slide, options);
  return sharp(pngBuffer)
    .toColorspace("srgb")
    .jpeg({
      quality: options?.quality ?? 92,
      mozjpeg: true,
    })
    .toBuffer();
}
