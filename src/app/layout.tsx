import type { Metadata } from "next";
import { Barlow_Condensed, DM_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const dmSans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Rodada na Tela — Jogos de Hoje na TV, YouTube e Disney+",
    template: "%s | Rodada na Tela",
  },
  description:
    "Agenda brasileira de futebol em horário de Brasília. Descubra qual partida assistir hoje no YouTube aberto ou Disney+, monte sua maratona e receba lembretes antes do início.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Rodada na Tela",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${barlowCondensed.variable} ${dmSans.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-white text-[#111827] font-sans flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
