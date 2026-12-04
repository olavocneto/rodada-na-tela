import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export function buildPublicMetadata(params: {
  title: string;
  description: string;
  canonicalPath: string;
}): Metadata {
  return {
    title: params.title,
    description: params.description,
    alternates: {
      canonical: params.canonicalPath,
    },
    openGraph: {
      title: params.title,
      description: params.description,
      url: params.canonicalPath,
      type: "website",
      locale: "pt_BR",
      siteName: "Rodada na Tela",
    },
  };
}
