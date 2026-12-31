import { ActHeader, padAct } from "@/components/home/act-header";
import { ActPhoto } from "@/components/home/act-photo";
import { HomePhotoLink } from "@/components/home/home-photo-link";
import { Container } from "@/components/ui/layout";
import { homeMonumentalSizes } from "@/lib/images/sizes";
import type { HomeActsData, JourneyComposition } from "@/lib/home/acts";
import type { GalleryDictionary, HomeDictionary, Locale } from "@/types/dictionary";
import type { CSSProperties } from "react";

// How each composition asks for its photograph. `sizes` follows the layout in
// app/home-acts.css; `position` is the focal point where the box crops.
const sceneMedia: Record<JourneyComposition, { sizes: string; position?: string }> = {
  framed: { sizes: "(width < 900px) 92vw, min(70vw, 1008px)" },
  vertical: { sizes: "(width < 900px) 78vw, min(38vw, 547px)" },
  intimate: { sizes: "(width < 900px) 90vw, 512px" },
  monumental: { sizes: homeMonumentalSizes, position: "72% 55%" },
  // On a wide window the graphics layer paints it at 1.5 pixels per CSS pixel
  // from the file chosen here, so it asks for that much.
  nocturne: { sizes: "(width < 900px) 100vw, min(120vw, 1760px)" },
};

// The sides each composition opens from (see lib/motion/home-choreography.ts).
const mattes: Partial<Record<JourneyComposition, string[]>> = {
  framed: ["top", "bottom", "left", "right"],
  vertical: ["top", "bottom"],
  monumental: ["top", "bottom", "left", "right"],
};

// Act III · The Journey. Five scenes in the approved prototype's order. Each
// one changes scale or framing (framed, vertical, a small honest print, the one
// frame that breaks its border, a night that closes) and the pauses between
// them are padding, not content. DOM and CSS only: every scene exposes its
// photograph as a `data-photo-plane` and its role as `data-journey-focus`, the
// points a later focus/depth layer attaches to without changing this markup.
export function HomeJourney({
  steps,
  home,
  gallery,
  locale,
}: {
  steps: HomeActsData["journey"];
  home: HomeDictionary;
  gallery: GalleryDictionary;
  locale: Locale;
}) {
  const total = steps.length;
  const sceneLabel = (current: number) =>
    home.acts.journey.scene.replace("{current}", padAct(current)).replace("{total}", padAct(total));

  return (
    <section
      id="selected-work"
      aria-labelledby="journey-title"
      className="rv-act rv-journey"
      data-act="journey"
      data-act-index="3"
    >
      <Container>
        <ActHeader
          index={2}
          label={home.acts.journey.label}
          title={home.acts.journey.title}
          headingId="journey-title"
          description={home.acts.journey.description}
        />
      </Container>

      <ol className="rv-journey__scenes">
        {steps.map(({ photo, composition }, index) => {
          const media = sceneMedia[composition];
          const label = `${photo.title}, ${gallery.categories[photo.category]}, ${photo.year}`;
          return (
            <li
              key={photo.id}
              className="rv-scene"
              data-composition={composition}
              data-journey-scene={index + 1}
              data-journey-focus={composition}
              data-exhibition-photo={photo.id}
              style={{
                "--scene": index + 1,
                "--scenes": total,
                "--ratio": photo.width / photo.height,
                "--native": `${photo.width}px`,
              } as CSSProperties}
            >
              <article className="rv-scene__body">
                <HomePhotoLink locale={locale} photoId={photo.id} returnAnchor="selected-work" label={label} className="rv-scene__link">
                  <ActPhoto
                    photo={photo}
                    sizes={media.sizes}
                    position={media.position}
                    className="rv-scene__plane"
                    priority={false}
                  >
                    <span aria-hidden="true" className="rv-shade" />
                    {mattes[composition]?.map((side) => <span key={side} aria-hidden="true" className={`rv-matte rv-matte--${side}`} />)}
                  </ActPhoto>
                </HomePhotoLink>
                <div className="rv-scene__cap">
                  <p className="rv-slate">
                    <b>{sceneLabel(index + 1)}</b>
                    <span aria-hidden="true" className="rv-slate__rule" />
                    <span>{gallery.categories[photo.category]}</span>
                    <span aria-hidden="true" className="rv-slate__rule" />
                    <span>{photo.year}</span>
                  </p>
                  <h3 className="rv-scene__title"><span className="rv-mask"><span>{photo.title}</span></span></h3>
                  <p className="rv-scene__note">{photo.description}</p>
                  {composition === "intimate" ? (
                    <p className="rv-slate rv-scene__native">
                      {home.acts.journey.nativeNote.replace("{width}", String(photo.width)).replace("{height}", String(photo.height))}
                    </p>
                  ) : null}
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
