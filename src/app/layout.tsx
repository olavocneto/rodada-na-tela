import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Rodada na Tela — Jogos de Hoje na TV, YouTube e Disney+",
    template: "%s | Rodada na Tela",
  },
  description:
    "Agenda brasileira de futebol em horário de Brasília. Descubra qual jogo assistir hoje no YouTube aberto ou Disney+, monte sua maratona e receba lembretes antes do início.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-zinc-950 text-zinc-100 flex flex-col">
        {children}
      </body>
    </html>
  );
}
