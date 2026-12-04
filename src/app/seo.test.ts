import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

describe("SEO sitemap & robots (#3)", () => {
  it("excludes /minha-maratona and /admin in robots.txt", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const disallowed = rules.flatMap((r) =>
      Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []
    );

    expect(disallowed).toContain("/minha-maratona");
    expect(disallowed).toContain("/admin");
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
    expect(urls.some((u) => u.includes("/competicoes/brasileirao-serie-a"))).toBe(
      true
    );
    expect(urls.some((u) => u.includes("/jogos/"))).toBe(true);
    expect(urls.some((u) => u.includes("/minha-maratona"))).toBe(false);
    expect(urls.some((u) => u.includes("/admin"))).toBe(false);
  });
});
