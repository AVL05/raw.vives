import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { wordmarkRatio, wordmarkSvg } from "../lib/brand";
import { photos } from "../lib/gallery-data";
import { homeCuration } from "../lib/home/curation";
import { getPublishedSeries } from "../lib/series/selectors";
import { shareCardSize } from "../lib/share-cards";

// Every photograph is placed whole on black: never cropped, never enlarged, so
// its proportions and its signature survive. The wordmark keeps its own column.
const { width: W, height: H } = shareCardSize;
const OUT = "public/og";
const COLUMN = 255;
const MARGIN = 40;
const GAP = 6;

type Photo = { id: number; ratio: number; width: number };
type Box = { photo: Photo; x: number; y: number; w: number; h: number };

const source = (id: number) => join("public/photos/optimized/original", `${id}.webp`);

async function load(id: number): Promise<Photo> {
  const { width, height } = await sharp(source(id)).metadata();
  if (!width || !height) throw new Error(`Unreadable photograph: ${id}`);
  return { id, width, ratio: width / height };
}

const row = (list: Photo[]) => {
  const ratio = list.reduce((sum, photo) => sum + photo.ratio, 0);
  return (x: number, y: number, w: number): Box[] => {
    const h = (w - GAP * (list.length - 1)) / ratio;
    let left = x;
    return list.map((photo) => {
      const box = { photo, x: left, y, w: h * photo.ratio, h };
      left += box.w + GAP;
      return box;
    });
  };
};

/** Rows of equal width, scaled together to fit the picture area. */
function stack(rows: Photo[][]): Box[] {
  const heightAt = (w: number) => rows.reduce((sum, list) => sum + row(list)(0, 0, w)[0].h, GAP * (rows.length - 1));
  let w = W - COLUMN;
  while (heightAt(w) > H) w -= 1;
  const x = W - w;
  let y = (H - heightAt(w)) / 2;
  return rows.flatMap((list) => {
    const boxes = row(list)(x, y, w);
    y += boxes[0].h + GAP;
    return boxes;
  });
}

/** One leading photograph and, beside it, others stacked to the same height. */
function lead(cover: Photo, side: Photo[]): Box[] {
  const inverse = side.reduce((sum, photo) => sum + 1 / photo.ratio, 0);
  const sideWidth = (h: number) => (h - GAP * (side.length - 1)) / inverse;
  let h = H;
  while (h * cover.ratio + GAP + sideWidth(h) > W - COLUMN) h -= 1;
  const x = W - (h * cover.ratio + GAP + sideWidth(h));
  let y = (H - h) / 2;
  const boxes: Box[] = [{ photo: cover, x, y, w: h * cover.ratio, h }];
  for (const photo of side) {
    const w = sideWidth(h);
    boxes.push({ photo, x: x + h * cover.ratio + GAP, y, w, h: w / photo.ratio });
    y += w / photo.ratio + GAP;
  }
  return boxes;
}

/** Centred on the card, where square previews crop, unless it would reach the wordmark. */
function single(photo: Photo): Box[] {
  const w = Math.min(W - COLUMN, H * photo.ratio, photo.width);
  const h = w / photo.ratio;
  return [{ photo, x: Math.max((W - w) / 2, COLUMN), y: (H - h) / 2, w, h }];
}

async function draw(name: string, boxes: Box[]) {
  const markWidth = COLUMN - MARGIN * 2;
  const markHeight = Math.round(markWidth / wordmarkRatio);
  const mark = await sharp(Buffer.from(wordmarkSvg("#f1f0eb")), { density: 144 }).resize(markWidth, markHeight).png().toBuffer();
  const pictures = await Promise.all(boxes.map(async ({ photo, x, y, w, h }) => ({
    input: await sharp(source(photo.id)).resize(Math.round(w), Math.round(h), { fit: "fill" }).toBuffer(),
    left: Math.min(Math.round(x), W - Math.round(w)),
    top: Math.max(0, Math.min(Math.round(y), H - Math.round(h))),
  })));
  await sharp({ create: { width: W, height: H, channels: 3, background: "#000" } })
    .composite([...pictures, { input: mark, left: MARGIN, top: H - MARGIN - markHeight }])
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(join(OUT, `${name}.jpg`));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  for (const file of readdirSync(OUT)) if (file.endsWith(".jpg")) rmSync(join(OUT, file));

  for (const { id } of photos) await draw(`photo-${id}`, single(await load(id)));

  const seriesList = getPublishedSeries();
  for (const series of seriesList) {
    const cover = await load(series.coverPhotoId);
    const others = await Promise.all(series.photoIds.filter((id) => id !== cover.id).map(load));
    // Portraits stand beside a landscape cover; everything else stacks beside it.
    const upright = others.filter((photo) => photo.ratio < 0.9);
    await draw(`series-${series.slug}`, upright.length > 1 ? stack([[cover, upright[0]]]) : lead(cover, others.slice(0, 2)));
  }

  // The storm chapter is almost black at this size; the opening photograph stands in.
  const chapter = homeCuration.chapterPhotoIds;
  const [fauna, architecture, urban, landscape, people, opening] = await Promise.all(
    [chapter.Fauna, chapter.Arquitectura, chapter.Urbano, chapter.Paisaje, chapter.Personas, homeCuration.heroPhotoId].map(load),
  );
  await draw("archive", stack([[fauna, urban, people], [architecture, opening, landscape]]));

  const covers = await Promise.all(seriesList.map((series) => load(series.coverPhotoId)));
  const [square, ...wide] = [...covers].sort((a, b) => a.ratio - b.ratio);
  await draw("series", lead(square, wide));
  console.log(`Drew ${readdirSync(OUT).length} share cards.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
