import { PhotoDetailBackLink } from "@/components/photo-detail/photo-detail-back-link";
import { PhotoDetailContextProvider } from "@/components/photo-detail/photo-detail-context";
import { PhotoDetailRelated } from "@/components/photo-detail/photo-detail-related";
import { PhotoBehind } from "@/components/photo-detail/photo-behind";
import { PhotoViewer } from "@/components/photo-detail/photo-viewer";
import { PhotoDetailSeries } from "@/components/photo-detail/photo-detail-series";
import { PhotoProcessDevelopmentTools } from "@/components/photo-process/photo-process-development-tools";
import { PhotoProcessSection } from "@/components/photo-process/photo-process-section";
import { Container } from "@/components/ui/layout";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buildArchivePhotos } from "@/lib/archive/selectors";
import { resolvePhotoProcess } from "@/lib/photo-process/selectors";
import { getClientImagesData } from "@/lib/images/client-data";
import { archivePageHref } from "@/lib/routes";
import { getLocalizedSeries, getSeriesForPhoto, getSeriesHref } from "@/lib/series/selectors";
import type { Dictionary, Locale } from "@/types/dictionary";
import type { ImagesData } from "@/types/photo";

export function PhotoDetailPage({ locale, photoId, imagesData, dictionary }: { locale: Locale; photoId: number; imagesData: ImagesData; dictionary: Dictionary }) {
  const photo = buildArchivePhotos(imagesData, locale).find((entry) => entry.id === photoId);
  const photoProcess = photo ? resolvePhotoProcess(photo) : null;
  const seriesMembership = photo ? getSeriesForPhoto(photo.id) : null;
  const localizedSeries = seriesMembership ? getLocalizedSeries(seriesMembership, locale) : null;
  const breadcrumbItems = [
    { label: dictionary.nav.gallery, href: archivePageHref(locale) },
    ...(localizedSeries ? [{ label: localizedSeries.title, href: getSeriesHref(locale, localizedSeries.slug) }] : []),
    ...(photo ? [{ label: photo.title }] : []),
  ];
  const detail = dictionary.photoDetail;
  return <PhotoDetailContextProvider locale={locale} currentId={photoId} imagesData={getClientImagesData(imagesData)}>
    <main id="main-content" tabIndex={-1} className="rv-projection">
      <PhotoViewer
        dictionary={detail}
        galleryDictionary={dictionary.gallery}
        trail={<>
          <PhotoDetailBackLink label={detail.back} seriesLabel={dictionary.series.backToSeries} selectionLabel={detail.backToSelection} />
          <Breadcrumbs items={breadcrumbItems} ariaLabel={dictionary.nav.breadcrumb} className="rv-room__crumbs" />
        </>}
        behind={<PhotoBehind dictionary={detail} galleryDictionary={dictionary.gallery} seriesDictionary={dictionary.series}>
          <PhotoDetailSeries locale={locale} dictionary={dictionary.series} />
        </PhotoBehind>}
      />
      <Container>
        {photoProcess ? <PhotoProcessSection process={photoProcess} locale={locale} dictionary={dictionary.photoProcess} /> : null}
        <div className="rv-projection__more"><PhotoDetailRelated dictionary={detail} galleryDictionary={dictionary.gallery} /></div>
      </Container>
      {process.env.NODE_ENV === "development" ? <PhotoProcessDevelopmentTools locale={locale} dictionary={dictionary.photoProcess} /> : null}
    </main>
  </PhotoDetailContextProvider>;
}
