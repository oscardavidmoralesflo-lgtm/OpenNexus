import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import type { CSSProperties } from "react";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";
import { brand } from "@/lib/brand";

// Inter handles interface text. Bricolage Grotesque carries the wordmark and headings.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-brand-display", display: "swap" });

export const metadata: Metadata = {
  title: brand.name,
  applicationName: brand.name,
  description: "Build, run and manage AI agents for every client of your agency.",
};

const brandStyle = {
  "--brand-night": brand.color.night,
  "--brand-ink": brand.color.ink,
  "--brand-paper": brand.color.paper,
  "--brand-iris": brand.color.iris,
  "--brand-iris-hover": brand.color.irisHover,
  "--brand-lilac": brand.color.lilac,
  "--brand-mint": brand.color.mint,
} as CSSProperties;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The theme bootstrap is a plain inline script, first thing in <body>, so it
  // runs during HTML parsing before any content paints (next/script's
  // beforeInteractive lands after the first markup in the app router, which is
  // late enough to flash). suppressHydrationWarning: the data-theme attribute
  // it stamps on <html> is meant to differ from the server markup.
  return (
    <html lang="en" style={brandStyle} suppressHydrationWarning>
      <body className={`${inter.variable} ${display.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
