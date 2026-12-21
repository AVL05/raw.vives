import { ActPhoto } from "@/components/home/act-photo";
import { padAct } from "@/components/home/act-header";
import { HomePhotoLink } from "@/components/home/home-photo-link";
import { Reveal } from "@/components/motion/reveal";
import { Container } from "@/components/ui/layout";
import type { HomeActsData } from "@/lib/home/acts";
import type { ArchiveSummary } from "@/lib/home/selectors";
import type { AboutDictionary, GalleryDictionary, HomeDictionary, Locale } from "@/types/dictionary";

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
          <Reveal className="rv-id__kicker">
            <p className="rv-slate">{padAct(1)} <span aria-hidden="true" className="rv-slate__rule" /> {home.acts.identity.label}</p>
          </Reveal>

          <h2 id="identity-title" className="rv-id__title">
            {words.slice(0, cut).join(" ")}{" "}
            <span className="rv-id__inset" aria-hidden="true" data-photo-plane-inline={inset.id}>
              <ActPhoto photo={inset} decorative sizes="(max-width: 899px) 40vw, 18vw" position="50% 62%" className="rv-id__inset-photo" />
            </span>{" "}
            {words.slice(cut).join(" ")}
          </h2>

          <Reveal className="rv-id__text" delay={0.05}>
            <p className="rv-id__lead">{home.manifesto.lead}</p>
            <p className="rv-slate rv-id__facts">
              <span>Alex Vicente</span><span aria-hidden="true" className="rv-slate__rule" /><span>{about.location}</span>
            </p>
            <p className="rv-slate rv-id__facts">
              <span>{summary.total} {gallery.items}</span><span aria-hidden="true" className="rv-slate__rule" />
              <span>{seriesCount} {home.series.reel.toLowerCase()}</span><span aria-hidden="true" className="rv-slate__rule" />
              <span>{summary.startYear}–{summary.endYear}</span>
            </p>
          </Reveal>

          <Reveal className="rv-id__plate" delay={0.1}>
            <figure data-act-depth="plate">
              <HomePhotoLink
                locale={locale}
                photoId={portrait.id}
                returnAnchor="identity"
                label={`${portrait.title}, ${gallery.categories[portrait.category]}, ${portrait.year}`}
                className="rv-id__plate-link"
              >
                <ActPhoto photo={portrait} sizes="(max-width: 899px) 66vw, 30vw" position="50% 40%" />
              </HomePhotoLink>
              <figcaption className="rv-slate">
                <span>{portrait.title}</span><span aria-hidden="true" className="rv-slate__rule" /><span>{portrait.year}</span>
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
