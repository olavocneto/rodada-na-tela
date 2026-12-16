import type { MetadataRoute } from "next";
import {
  getActiveCompetitions,
  getActiveTeamsForSitemap,
  getMatchesForSitemap,
} from "@/lib/data/repository";
import { CHANNELS } from "@/lib/domain/channels";
import { getLatestDataTimestampIso } from "@/lib/domain/schedule";
import { SITE_URL } from "@/lib/seo/metadata";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const nowIso = now.toISOString();

  const [competitions, matches, activeTeams] = await Promise.all([
    getActiveCompetitions(),
    getMatchesForSitemap(now),
    getActiveTeamsForSitemap(now),
  ]);

  const globalLastMod = new Date(getLatestDataTimestampIso(matches, nowIso));

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: globalLastMod,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/jogos-de-amanha`,
      lastModified: globalLastMod,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/jogos-do-fim-de-semana`,
      lastModified: globalLastMod,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    ...CHANNELS.map((channel) => ({
      url: `${SITE_URL}${channel.path}`,
      lastModified: globalLastMod,
      changeFrequency: "hourly" as const,
      priority: 0.85,
    })),
    {
      url: `${SITE_URL}/sobre`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contato`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/politica-de-privacidade`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/termos-de-uso`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const competitionRoutes: MetadataRoute.Sitemap = competitions.map((comp) => {
    const compMatches = matches.filter((m) => m.competition.slug === comp.slug);
    const compLastMod =
      compMatches.length > 0
        ? new Date(getLatestDataTimestampIso(compMatches, nowIso))
        : globalLastMod;
    return {
      url: `${SITE_URL}/competicoes/${comp.slug}`,
      lastModified: compLastMod,
      changeFrequency: "daily",
      priority: 0.8,
    };
  });

  const teamRoutes: MetadataRoute.Sitemap = activeTeams.map((team) => ({
    url: `${SITE_URL}/times/${team.slug}`,
    lastModified: team.lastModified,
    changeFrequency: "daily",
    priority: 0.75,
  }));

  const matchRoutes: MetadataRoute.Sitemap = matches.map((match) => ({
    url: `${SITE_URL}/jogos/${match.slug}`,
    lastModified: new Date(getLatestDataTimestampIso([match], nowIso)),
    changeFrequency: "hourly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...competitionRoutes, ...teamRoutes, ...matchRoutes];
}
