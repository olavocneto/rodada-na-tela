import type { MetadataRoute } from "next";
import {
  getActiveCompetitions,
  getUpcomingSchedule,
} from "@/lib/data/repository";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [competitions, matches] = await Promise.all([
    getActiveCompetitions(),
    getUpcomingSchedule(7),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/jogos-de-amanha`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/jogos-do-fim-de-semana`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/jogos-no-youtube`,
      changeFrequency: "hourly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/jogos-na-disney-plus`,
      changeFrequency: "hourly",
      priority: 0.85,
    },
  ];

  const competitionRoutes: MetadataRoute.Sitemap = competitions.map((comp) => ({
    url: `${SITE_URL}/competicoes/${comp.slug}`,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const matchRoutes: MetadataRoute.Sitemap = matches.map((match) => ({
    url: `${SITE_URL}/jogos/${match.slug}`,
    changeFrequency: "hourly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...competitionRoutes, ...matchRoutes];
}
