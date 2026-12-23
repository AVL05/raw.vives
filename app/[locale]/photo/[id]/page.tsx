import { Footer } from "@/components/footer";
import { Navigation } from "@/components/navigation";
import { PhotoDetailPage } from "@/components/photo-detail/photo-detail-page";
import { PageShell } from "@/components/ui/layout";
import { buildArchivePhotos } from "@/lib/archive/selectors";
import { getDictionary, locales } from "@/lib/dictionary";
import { photos } from "@/lib/gallery-data";
import imagesDataJson from "@/lib/images-data.json";
import { getClientImagesData } from "@/lib/images/client-data";
import { getPhotoSlug, resolvePhotoParam } from "@/lib/photos";
import { buildPhotoStructuredData, getCleanPhotoPath } from "@/lib/photo-detail/seo";
import { buildBreadcrumbList } from "@/lib/seo/breadcrumbs";
import { getLocalizedSeries, getSeriesForPhoto } from "@/lib/series/selectors";
import { photoShareCard } from "@/lib/share-cards";
import { siteUrl } from "@/lib/site-config";
import type { Locale } from "@/types/dictionary";
import type { ImagesData } from "@/types/photo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

const imagesData = imagesDataJson as ImagesData;
const clientImagesData = getClientImagesData(imagesData);

export function generateStaticParams() {
  // Numeric ids stay canonical; slug aliases make /photo/[slug] work without
  // breaking existing URLs.
  const seen = new Set<string>();
  return locales.flatMap((locale) =>
    photos.flatMap((photo) => {
      const params = [{ locale, id: String(photo.id) }, { locale, id: getPhotoSlug(photo) }];
      return params.filter((entry) => {
        const key = `${entry.locale}/${entry.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }),
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const photoId = resolvePhotoParam(id);
  const photo = photoId === null ? undefined : buildArchivePhotos(imagesData, locale).find((entry) => entry.id === photoId);
  if (!photo) return { title: locale === "es" ? "Fotografía no encontrada" : "Photograph not found", robots: { index: false, follow: true } };
  const cleanPath = getCleanPhotoPath(locale, photo.id);
  const card = photoShareCard(photo.id, photo.alt || photo.title);
  const alternateLocale = locale === "es" ? "en" : "es";
  const title = locale === "es" ? `${photo.title} — Fotografía de Alex Vicente` : `${photo.title} — Photography by Alex Vicente`;
  return {
    title,
    description: photo.description,
    alternates: { canonical: cleanPath, languages: { "es-ES": `/es/photo/${photo.id}`, "en-US": `/en/photo/${photo.id}`, "x-default": `/en/photo/${photo.id}` } },
    openGraph: { type: "article", locale: locale === "es" ? "es_ES" : "en_US", alternateLocale: alternateLocale === "es" ? ["es_ES"] : ["en_US"], url: cleanPath, title, description: photo.description, siteName: "raw.vives — Visual Archive", images: [card] },
    twitter: { card: "summary_large_image", title, description: photo.description, images: [card] },
  };
}

export default async function PhotoPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  const photoId = resolvePhotoParam(id);
  const photo = photoId === null ? undefined : buildArchivePhotos(imagesData, locale).find((entry) => entry.id === photoId);
  if (!photo) notFound();
  const dictionary = await getDictionary(locale);
  const seriesMembership = getSeriesForPhoto(photo.id);
  const localizedSeries = seriesMembership ? getLocalizedSeries(seriesMembership, locale) : null;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      buildPhotoStructuredData(photo, locale),
      buildBreadcrumbList([
        { name: dictionary.nav.gallery, url: `${siteUrl}/${locale}/archive` },
        ...(localizedSeries ? [{ name: localizedSeries.title, url: `${siteUrl}/${locale}/series/${localizedSeries.slug}` }] : []),
        { name: photo.title },
      ]),
    ],
  };
  return <PageShell as="div">
    <Navigation dictionary={dictionary.nav} currentLocale={locale} isHome={false} currentPath={`/${locale}/photo/${id}`} />
    <PhotoDetailPage locale={locale} photoId={photo.id} imagesData={clientImagesData} dictionary={dictionary} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    <Footer currentLocale={locale} dictionary={dictionary.nav} />
  </PageShell>;
}
