import type { Metadata, Viewport } from "next";
import {
  Great_Vibes,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import type { ReactNode } from "react";
import { GuestWorkspaceProvider } from "@/lib/guest-store";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-script",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nikahin — Nikahin tanpa ribet",
  description:
    "Ruang persiapan pernikahan tenang untuk pasangan Indonesia: tabungan, budget, vendor & survey, konsep acara, dan asisten AI berpratinjau aman.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/assets/intro/nikahin-logo.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#122344",
  width: "device-width",
  initialScale: 1,
};

const ANTI_FOUC_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('nikahin:theme');var ok=['navy-gold','sage-ivory','burgundy-gold','blush-champagne'];document.documentElement.dataset.theme=ok.indexOf(t)!==-1?t:'navy-gold';}catch(e){document.documentElement.dataset.theme='navy-gold';}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-theme="navy-gold"
      suppressHydrationWarning
      className={`${playfair.variable} ${jakarta.variable} ${greatVibes.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: ANTI_FOUC_THEME_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink-primary antialiased selection:bg-brand-accent/25 selection:text-brand-primary">
        <GuestWorkspaceProvider>{children}</GuestWorkspaceProvider>
      </body>
    </html>
  );
}
