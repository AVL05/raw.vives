import type { Metadata, Viewport } from "next";
import { Manrope, Prata } from "next/font/google";
import type React from "react";
import { Analytics } from "@/components/analytics";
import { MotionProvider } from "@/components/motion/motion-provider";
import { MotionDevelopmentTools } from "@/components/motion/development-tools";
import { PhotoFrameDevelopmentTools } from "@/components/graphics/photo-frame-development-tools";
import { DocumentLanguageBootstrap } from "@/components/document-language-bootstrap";
import { homeShareCard } from "@/lib/share-cards";
import { siteUrl } from "@/lib/site-config";
import "./globals.css";

const prata = Prata({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-prata",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#080808",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "raw.vives | Visual Archive",
    template: "%s | raw.vives",
  },
  description:
    "Photographs by Alex Vicente: mountains, sea, cities, animals and storms. A personal archive, made for the joy of it.",
  keywords: [
    "archivo visual",
    "fotografía",
    "Alex Vicente",
    "galería fotográfica",
    "fotografía de viajes",
    "fotografía urbana",
    "fotografía de naturaleza",
    "visual archive",
  ],
  authors: [{ name: "Alex Vicente" }],
  creator: "Alex Vicente",
  publisher: "Alex Vicente",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/en",
    languages: {
      es: "/es",
      en: "/en",
      "x-default": "/en",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/en",
    title: "raw.vives | Visual Archive by Alex Vicente",
    description:
      "Photographs by Alex Vicente: mountains, sea, cities, animals and storms. A personal archive, made for the joy of it.",
    siteName: "raw.vives — Visual Archive",
    images: [homeShareCard("en")],
  },
  twitter: {
    card: "summary_large_image",
    title: "raw.vives | Visual Archive by Alex Vicente",
    description:
      "Photographs by Alex Vicente: mountains, sea, cities, animals and storms. A personal archive, made for the joy of it.",
    images: [homeShareCard("en")],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/favicon-16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${prata.variable} ${manrope.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <DocumentLanguageBootstrap />
      </head>
      <body className="relative bg-background font-sans text-foreground">
        <div className="noise-texture" aria-hidden="true" />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Person",
                  "@id": `${siteUrl}/#person`,
                  name: "Alex Vicente",
                  url: siteUrl,
                  description:
                    "Author of the photographs in raw.vives, a personal archive of photography and visual storytelling.",
                  sameAs: [
                    "https://www.instagram.com/raw.vives/",
                    "https://aleviclop.dev/",
                  ],
                  email: "mailto:alexviclop@gmail.com",
                },
                {
                  "@type": "WebSite",
                  "@id": `${siteUrl}/#website`,
                  url: siteUrl,
                  name: "raw.vives",
                  alternateName: "raw.vives — Visual Archive by Alex Vicente",
                  publisher: { "@id": `${siteUrl}/#person` },
                  inLanguage: ["es", "en"],
                  potentialAction: (["es", "en"] as const).map((locale) => ({
                    "@type": "SearchAction",
                    target: {
                      "@type": "EntryPoint",
                      urlTemplate: `${siteUrl}/${locale}/archive?q={search_term_string}`,
                    },
                    "query-input": "required name=search_term_string",
                    inLanguage: locale,
                  })),
                },
                {
                  "@type": "ImageGallery",
                  "@id": `${siteUrl}/#gallery`,
                  name: "raw.vives — Visual Archive",
                  description:
                    "Photographs by Alex Vicente: mountains, sea, cities, animals and storms. A personal archive, made for the joy of it.",
                  creator: { "@id": `${siteUrl}/#person` },
                },
              ],
            }),
          }}
        />

        <MotionProvider>
          <div className="flex min-h-screen flex-col">{children}</div>
          <MotionDevelopmentTools />
          <PhotoFrameDevelopmentTools />
        </MotionProvider>
        <Analytics />
      </body>
    </html>
  );
}
