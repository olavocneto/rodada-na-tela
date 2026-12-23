import type { Metadata } from "next";

function normalizeOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const protocol = /^localhost(?::|\/|$)/i.test(trimmed) ? "http://" : "https://";
  return `${protocol}${trimmed}`;
}

/**
 * Resolves the canonical site origin from explicit configuration or Vercel system env vars,
 * falling back to localhost only when no deployment URL is available.
 */
export function resolveSiteUrl(env: NodeJS.ProcessEnv = process.env): string {
  const explicitUrl =
    env.NEXT_PUBLIC_SITE_URL?.trim() || env.SITE_URL?.trim();
  if (explicitUrl) {
    return normalizeOrigin(explicitUrl);
  }

  const vercelUrl =
    env.VERCEL_URL?.trim() || env.NEXT_PUBLIC_VERCEL_URL?.trim();
  const vercelProdUrl =
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL?.trim();

  if (env.VERCEL_ENV === "preview" && vercelUrl) {
    return normalizeOrigin(vercelUrl);
  }
  if (vercelProdUrl) {
    return normalizeOrigin(vercelProdUrl);
  }
  if (vercelUrl) {
    return normalizeOrigin(vercelUrl);
  }

  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();

export function buildPublicMetadata(params: {
  title: string | { absolute: string };
  description: string;
  canonicalPath: string;
  noIndex?: boolean;
}): Metadata {
  const resolvedTitle =
    typeof params.title === "string" ? params.title : params.title.absolute;

  return {
    title: params.title,
    description: params.description,
    alternates: {
      canonical: params.canonicalPath,
    },
    robots: params.noIndex
      ? {
          index: false,
          follow: true,
        }
      : {
          index: true,
          follow: true,
        },
    openGraph: {
      title: resolvedTitle,
      description: params.description,
      url: params.canonicalPath,
      type: "website",
      locale: "pt_BR",
      siteName: "Rodada na Tela",
    },
  };
}
