import { ActPhoto } from "@/components/home/act-photo";
import { Container } from "@/components/ui/layout";
import type { NarrativePhoto } from "@/lib/home/selectors";
import { homeClosingSizes } from "@/lib/images/sizes";
import { archivePageHref } from "@/lib/routes";
import type { HomeDictionary, Locale } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

// Act VI · The Author (closing frame). One wide photograph under a single
// sentence, signed by its author, and the way back into the archive. It ends
// the home on an image, not on a list of links.
export function HomeClosing({
  photo,
  home,
  locale,
}: {
  photo: NarrativePhoto;
  home: HomeDictionary;
  locale: Locale;
}) {
  return (
    <section
      aria-labelledby="closing-title"
      className="rv-act rv-closing"
      data-act="closing"
      data-act-index="7"
    >
      <ActPhoto photo={photo} sizes={homeClosingSizes(photo)} position="50% 45%" className="rv-closing__photo">
        <span aria-hidden="true" className="rv-shade" />
      </ActPhoto>
      <div className="rv-closing__scrim" aria-hidden="true" />
      <Container className="rv-closing__body">
        <div>
          <h2 id="closing-title" className="rv-closing__title"><span className="rv-mask"><span>{home.closing.title}</span></span></h2>
          <p className="rv-closing__lead">{home.closing.description}</p>
          <p className="rv-closing__sign">Alex Vicente</p>
          <Link href={archivePageHref(locale)} className="rv-editorial-link">
            {home.closing.archiveCta}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
