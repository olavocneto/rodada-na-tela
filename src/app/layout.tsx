import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, DM_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/seo/metadata";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#082e22" },
    { media: "(prefers-color-scheme: dark)", color: "#082e22" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Rodada na Tela: Jogos de Hoje na TV, YouTube e Disney+",
    template: "%s | Rodada na Tela",
  },
  description:
    "Agenda brasileira de futebol em horário de Brasília. Descubra qual partida assistir hoje no YouTube aberto ou Disney+, monte sua maratona e receba lembretes antes do início.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Rodada na Tela",
  },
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
      <body className="min-h-full bg-canvas text-ink font-sans flex flex-col selection:bg-pitch selection:text-on-pitch">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
