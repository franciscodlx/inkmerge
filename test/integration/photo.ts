import sharp from 'sharp';
import type { Photo } from '@/application/ports';
import { cornersOf, fitHomography, type Point, project } from '@/domain/geometry';
import { PAGE } from '@/domain/layout';

export type Stroke = readonly Point[];

export interface Shot {
  /** Where the page's corners land in the photo, clockwise from top left. */
  readonly corners: readonly [Point, Point, Point, Point];
  readonly width: number;
  readonly height: number;
  /** Brightness left at the darkest edge of the frame, from 0 to 1. */
  readonly shade?: number;
  readonly noise?: number;
  readonly blur?: number;
  /** Bends the page: millimetres of sideways bulge halfway down. */
  readonly bulgeMm?: number;
  /** A hand or phone between the lamp and the page: light left inside a hard-edged diagonal band. */
  readonly shadow?: number;
  /** Quality of the JPEG the phone saved, from 1 to 100. */
  readonly jpeg?: number;
  /** How black the printer prints, from 0 to 1. A tired cartridge is about 0.5. */
  readonly toner?: number;
  readonly pen?: { readonly color: string; readonly widthMm: number };
}

const SCALE = 10;

/** Prints the page, writes on it, and photographs it: everything a phone does to a sheet of paper, on purpose. */
export const photograph = async (svg: string, strokes: readonly Stroke[], shot: Shot): Promise<Photo> => {
  const ink = strokes
    .map((points) => `<polyline points="${points.map(({ x, y }) => `${x},${y}`).join(' ')}"/>`)
    .join('');
  const pen = shot.pen ?? { color: '#1f3fa8', widthMm: 0.6 };
  const size = [Math.round(PAGE.width * SCALE), Math.round(PAGE.height * SCALE)] as const;
  const toner = shot.toner ?? 1;
  const written = `<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}" viewBox="0 0 ${PAGE.width} ${PAGE.height}"><g fill="none" stroke="${pen.color}" stroke-width="${pen.widthMm}" stroke-linecap="round" stroke-linejoin="round">${ink}</g></svg>`;
  const printed = await sharp(Buffer.from(svg), { density: 25.4 * SCALE })
    .resize(...size, { fit: 'fill' })
    .removeAlpha()
    .linear(toner, 255 * (1 - toner))
    .png()
    .toBuffer();
  const page = await sharp(printed)
    .composite([{ input: Buffer.from(written), blend: 'multiply' }])
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [w, h] = [page.info.width, page.info.height];
  const toPage = fitHomography(
    cornersOf({ x: 0, y: 0, width: w, height: h }).map((to, i) => ({ from: shot.corners[i]!, to })),
  )!;
  const random = seeded(7);
  const out = Buffer.alloc(shot.width * shot.height * 3);
  for (let y = 0; y < shot.height; y++) {
    for (let x = 0; x < shot.width; x++) {
      const at = project(toPage, { x, y });
      const bulge = (shot.bulgeMm ?? 0) * SCALE * Math.sin((Math.PI * at.y) / h);
      const [px, py] = [Math.round(at.x + bulge), Math.round(at.y)];
      const inside = px >= 0 && py >= 0 && px < w && py < h;
      const across = (x + y * 0.6) / shot.width;
      const shadow = across > 0.55 && across < 1.05 ? (shot.shadow ?? 1) : 1;
      const light = (1 - (1 - (shot.shade ?? 1)) * (x / shot.width)) * shadow;
      for (let c = 0; c < 3; c++) {
        const base = inside ? page.data[(py * w + px) * 3 + c]! : 96;
        const value = base * light + (random() - 0.5) * 2 * (shot.noise ?? 0);
        out[(y * shot.width + x) * 3 + c] = Math.min(255, Math.max(0, value));
      }
    }
  }
  let image = sharp(out, { raw: { width: shot.width, height: shot.height, channels: 3 } });
  if (shot.blur) image = image.blur(shot.blur);
  if (shot.jpeg) image = sharp(await image.jpeg({ quality: shot.jpeg }).toBuffer());
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
};

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
