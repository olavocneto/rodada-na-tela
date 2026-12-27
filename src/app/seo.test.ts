import { describe, expect, it } from "vitest";
import { buildPublicMetadata, resolveSiteUrl } from "@/lib/seo/metadata";
import robots from "./robots";
import sitemap from "./sitemap";

describe("SEO sitemap & robots (#3)", () => {
  it("excludes /admin in robots.txt and keeps /minha-maratona crawlable for noindex", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const disallowed = rules.flatMap((r) =>
      Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []
    );

    expect(disallowed).toContain("/admin");
    expect(disallowed).not.toContain("/minha-maratona");
    expect(config.sitemap).toMatch(/sitemap\.xml$/);
  });

  it("includes all public search-oriented routes, competitions, and matches in sitemap.xml", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith("/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-de-amanha"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-do-fim-de-semana"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-no-youtube"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-na-disney-plus"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-na-cazetv"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-na-globo"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-no-sportv"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-no-premiere"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-no-prime-video"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/jogos-na-espn"))).toBe(true);
    expect(urls.some((u) => u.includes("/competicoes/brasileirao-serie-a"))).toBe(
      true
    );
    expect(urls.some((u) => u.includes("/times/corinthians"))).toBe(true);
    expect(urls.some((u) => u.includes("/jogos/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/sobre"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/contato"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/politica-de-privacidade"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/termos-de-uso"))).toBe(true);
    expect(urls.some((u) => u.includes("/minha-maratona"))).toBe(false);
    expect(urls.some((u) => u.includes("/admin"))).toBe(false);
    expect(
      entries
        .filter((e) => e.lastModified !== undefined)
        .every((e) => e.lastModified instanceof Date)
    ).toBe(true);
  });

  it("builds dynamic SEO metadata with canonical URL and pt_BR Open Graph", () => {
    const meta = buildPublicMetadata({
      title: "Jogos no YouTube — Rodada na Tela",
      description: "Partidas gratuitas no YouTube aberto.",
      canonicalPath: "/jogos-no-youtube",
    });

    expect(meta.title).toBe("Jogos no YouTube — Rodada na Tela");
    expect(meta.alternates?.canonical).toBe("/jogos-no-youtube");
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.openGraph).toMatchObject({
      title: "Jogos no YouTube — Rodada na Tela",
      url: "/jogos-no-youtube",
      locale: "pt_BR",
      siteName: "Rodada na Tela",
    });

    const noIndexMeta = buildPublicMetadata({
      title: "Time sem jogos",
      description: "Sem partidas.",
      canonicalPath: "/times/time-sem-jogos",
      noIndex: true,
    });
    expect(noIndexMeta.robots).toEqual({ index: false, follow: true });
  });

  it("resolves production and preview URLs without falling back to localhost on Vercel", () => {
    expect(
      resolveSiteUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "rodadanatela.com.br",
        VERCEL_URL: "rodada-na-tela-abc123.vercel.app",
      })
    ).toBe("https://rodadanatela.com.br");

    expect(
      resolveSiteUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "preview",
        VERCEL_PROJECT_PRODUCTION_URL: "rodadanatela.com.br",
        VERCEL_URL: "rodada-na-tela-preview.vercel.app",
      })
    ).toBe("https://rodada-na-tela-preview.vercel.app");

    expect(
      resolveSiteUrl({
        NODE_ENV: "production",
        NEXT_PUBLIC_SITE_URL: "https://custom.rodadanatela.com.br/",
        VERCEL_PROJECT_PRODUCTION_URL: "rodadanatela.com.br",
      })
    ).toBe("https://custom.rodadanatela.com.br");

    expect(resolveSiteUrl({ NODE_ENV: "development" })).toBe(
      "http://localhost:3000"
    );
  });
});
