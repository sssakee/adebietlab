import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/site";
import { SoundEffects } from "@/components/SoundEffects";
import { BackgroundMusic } from "@/components/Music";
import { THEME_SCRIPT } from "@/lib/theme";

const description = "5–11 сынып оқушылары мен қазақ әдебиеті мұғалімдеріне арналған зертхана: өлең өлшегіш, кейіпкер картасы, оқиға желісі және ЖИ көмекшісі.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "ӘдебиетLab", template: "%s · ӘдебиетLab" },
  openGraph: { type: "website", locale: "kk_KZ", siteName: "ӘдебиетLab", title: "ӘдебиетLab — қазақ әдебиеті зертханасы", description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "ӘдебиетLab — қазақ әдебиеті зертханасы" }] },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  description,
  icons: { apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef5ff" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1729" },
  ],
  viewportFit: "cover", // lets the phone bottom bar use env(safe-area-inset-bottom)
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme before React hydrates.
    <html lang="kk" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preload" href="/fonts/JUZ40-Bold.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/JUZ40-Medium.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body className="min-h-dvh">
        {children}
        <SoundEffects />
        <BackgroundMusic />
      </body>
    </html>
  );
}
