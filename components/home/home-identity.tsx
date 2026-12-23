import { ActPhoto } from "@/components/home/act-photo";
import { padAct } from "@/components/home/act-header";
import { HomePhotoLink } from "@/components/home/home-photo-link";
import { Container } from "@/components/ui/layout";
import type { HomeActsData } from "@/lib/home/acts";
import type { ArchiveSummary } from "@/lib/home/selectors";
import type { AboutDictionary, GalleryDictionary, HomeDictionary, Locale } from "@/types/dictionary";
import type { CSSProperties } from "react";

// Act II · The Identity. A typographic pause after the hero: the authorial
// statement set at monumental scale with a small crop of a photograph standing
// inside the sentence, and one tall plate that gives the text its counterweight.
// Every string already exists in the dictionaries; nothing is invented.
export function HomeIdentity({
  data,
  home,
  about,
  gallery,
  summary,
  seriesCount,
  locale,
}: {
  data: HomeActsData["identity"];
  home: HomeDictionary;
  about: AboutDictionary;
  gallery: GalleryDictionary;
  summary: ArchiveSummary;
  seriesCount: number;
  locale: Locale;
}) {
  const { portrait, inset } = data;
  const words = home.manifesto.title.split(" ");
  const cut = Math.ceil(words.length / 2);

  return (
    <section
      id="identity"
      aria-labelledby="identity-title"
      className="rv-act rv-id"
      data-act="identity"
      data-act-index="2"
    >
      <Container>
        <div className="rv-id__grid">
          <div className="rv-id__kicker">
            <p className="rv-slate">{padAct(1)} <span aria-hidden="true" className="rv-slate__rule" /> {home.acts.identity.label}</p>
          </div>

          <h2 id="identity-title" className="rv-id__title">
            <span data-cine="phrase">{words.slice(0, cut).join(" ")}</span>{" "}
            <span className="rv-id__inset" aria-hidden="true" data-photo-plane-inline={inset.id}>
              <ActPhoto photo={inset} decorative sizes="(width < 900px) 40vw, min(18vw, 260px)" position="50% 62%" className="rv-id__inset-photo" />
            </span>{" "}
            <span data-cine="phrase">{words.slice(cut).join(" ")}</span>
          </h2>

          <div className="rv-id__text">
            <p className="rv-id__lead">{home.manifesto.lead}</p>
            <p className="rv-slate rv-id__facts">
              <span>Alex Vicente</span><span aria-hidden="true" className="rv-slate__rule" /><span>{about.location}</span>
            </p>
            <p className="rv-slate rv-id__facts">
              <span>{summary.total} {gallery.items}</span><span aria-hidden="true" className="rv-slate__rule" />
              <span>{seriesCount} {home.series.reel.toLowerCase()}</span><span aria-hidden="true" className="rv-slate__rule" />
              <span>{summary.startYear}–{summary.endYear}</span>
            </p>
          </div>

          <div className="rv-id__plate">
            <figure data-act-depth="plate" style={{ "--ratio": portrait.width / portrait.height, "--native": `${portrait.width}px` } as CSSProperties}>
              <HomePhotoLink
                locale={locale}
                photoId={portrait.id}
                returnAnchor="identity"
                label={`${portrait.title}, ${gallery.categories[portrait.category]}, ${portrait.year}`}
                className="rv-id__plate-link"
              >
                <ActPhoto photo={portrait} sizes="(width < 900px) 66vw, min(31vw, 446px)" position="50% 40%" />
              </HomePhotoLink>
              <figcaption className="rv-slate">
                <span>{portrait.title}</span><span aria-hidden="true" className="rv-slate__rule" /><span>{portrait.year}</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </Container>
    </section>
  );
}
