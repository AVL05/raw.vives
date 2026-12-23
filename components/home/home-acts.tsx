import { Contact } from "@/components/contact";
import { FaqSection } from "@/components/faq/faq-section";
import { HomeArchive } from "@/components/home/home-archive";
import { HomeAuthor } from "@/components/home/home-author";
import { HomeChapters, type HomeChapterEntry } from "@/components/home/home-chapters";
import { HomeClosing } from "@/components/home/home-closing";
import { HomeIdentity } from "@/components/home/home-identity";
import { HomeJourney } from "@/components/home/home-journey";
import { getHomeActsData } from "@/lib/home/acts";
import { assertValidHomeExperience, homeExperienceConfig, orderHomeSeries } from "@/lib/home/experience";
import { homeCuration } from "@/lib/home/curation";
import { getArchiveSummary, getNarrativePhotos } from "@/lib/home/selectors";
import { getLocalizedSeries, getPublishedSeries, resolveSeriesPhotos } from "@/lib/series/selectors";
import type { Dictionary, Locale } from "@/types/dictionary";
import type { ImagesData } from "@/types/photo";
import { Fragment, type ReactNode } from "react";

// Acts II to VI of Beyond the Frame (the hero, act I, is mounted by the page).
// Server-rendered: the acts are static compositions, so the only client code
// they bring is the photograph link, the reveal wrapper and the contact form.
// Order comes from `homeExperienceConfig.sectionOrder`.
export function HomeActs({
  dictionary,
  locale,
  imagesData,
}: {
  dictionary: Dictionary;
  locale: Locale;
  imagesData: ImagesData;
}) {
  assertValidHomeExperience(homeCuration);
  const acts = getHomeActsData(imagesData, locale);
  const summary = getArchiveSummary();
  const narrativePhotos = getNarrativePhotos(imagesData, locale);
  const published = orderHomeSeries(getPublishedSeries());
  const chapters = published.flatMap((raw): HomeChapterEntry[] => {
    const frames = resolveSeriesPhotos(raw, narrativePhotos);
    return frames.length > 0 ? [{ series: getLocalizedSeries(raw, locale), frames }] : [];
  });

  return (
    <>
      {homeExperienceConfig.sectionOrder.filter((section) => section !== "hero").map((section) => {
        let content: ReactNode = null;
        if (section === "identity") {
          content = <HomeIdentity data={acts.identity} home={dictionary.home} about={dictionary.about} gallery={dictionary.gallery} summary={summary} seriesCount={chapters.length} locale={locale} />;
        }
        if (section === "selectedWork") {
          content = <HomeJourney steps={acts.journey} home={dictionary.home} gallery={dictionary.gallery} locale={locale} />;
        }
        if (section === "series") content = <HomeChapters entries={chapters} home={dictionary.home} locale={locale} />;
        if (section === "archive") {
          content = <HomeArchive data={acts.archive} summary={summary} home={dictionary.home} gallery={dictionary.gallery} locale={locale} />;
        }
        if (section === "author") content = <HomeAuthor home={dictionary.home} about={dictionary.about} summary={summary} locale={locale} />;
        if (section === "contact") content = <><Contact dictionary={dictionary.contact} locale={locale} /><FaqSection dictionary={dictionary.faq} /></>;
        if (section === "closing") content = <HomeClosing photo={acts.closing} home={dictionary.home} locale={locale} />;
        return <Fragment key={section}>{content}</Fragment>;
      })}
    </>
  );
}
