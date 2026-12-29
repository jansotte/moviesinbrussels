import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Anybody, Archivo } from "next/font/google";
import { notFound } from "next/navigation";
import { tabIcon } from "@/components/ticket";
import { today } from "@/domain/time";
import { routing } from "@/routing";
import "../globals.css";

const anybody = Anybody({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-anybody" });
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo" });

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations();
  const shown = { title: t("title"), description: t("description") };
  // Chat apps show openGraph and opengraph-image.png beside a shared link.
  const metadataBase = new URL("https://www.moviesinbrussels.com");
  return { ...shown, metadataBase, openGraph: { ...shown, type: "website", url: `/${locale}` }, robots: { index: false } }; // Personal use.
}
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f4ee" },
    { media: "(prefers-color-scheme: dark)", color: "#131211" },
  ],
};

export default async function Layout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return (
    <html lang={locale} className={`${anybody.variable} ${archivo.variable}`}>
      {/* Browsers ignore an icon outside the head, where the page itself arrives too late. app.tsx then gives it the chosen day's colour. */}
      <head>
        <link rel="icon" type="image/svg+xml" href={tabIcon(today())} />
      </head>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
