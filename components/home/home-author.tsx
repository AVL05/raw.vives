import { ActHeader } from "@/components/home/act-header";
import { AboutBio } from "@/components/about/about-bio";
import { Reveal } from "@/components/motion/reveal";
import { Container } from "@/components/ui/layout";
import type { ArchiveSummary } from "@/lib/home/selectors";
import type { AboutDictionary, HomeDictionary, Locale } from "@/types/dictionary";

// Act VI · The Author (first half). The name at display scale, then the plain
// words and facts that already live in the dictionaries and the catalogue:
// role, two short paragraphs, the credits roll and the existing outside links.
export function HomeAuthor({
  home,
  about,
  summary,
  locale,
}: {
  home: HomeDictionary;
  about: AboutDictionary;
  summary: ArchiveSummary;
  locale: Locale;
}) {
  const credits = [
    [home.credits.photography, "Alex Vicente"],
    [home.credits.archive, `${summary.total} ${home.series.photographs} · ${summary.startYear}–${summary.endYear}`],
    [home.credits.from, about.location],
    [home.credits.language, home.credits.languages],
  ] as const;

  return (
    <section
      id="about"
      aria-labelledby="author-title"
      className="rv-act rv-author"
      data-act="author"
      data-act-index="6"
    >
      <Container>
        <ActHeader index={5} label={home.acts.author.label} title={about.title} headingId="author-title" />

        <div className="rv-author__grid">
          <Reveal className="rv-author__name">
            <p aria-hidden="true" className="rv-author__display">Alex<br />Vicente</p>
          </Reveal>
          <Reveal className="rv-author__bio" delay={0.06}>
            <AboutBio about={about} locale={locale} />
          </Reveal>
          <Reveal className="rv-author__credits" delay={0.1}>
            <p className="rv-slate">{home.credits.label}</p>
            <dl className="rv-credits__roll">
              {credits.map(([role, value]) => (
                <div key={role}>
                  <dt>{role}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
