import type { HandwritingReader, Reading } from '@/application/ports';
import type { GrayImage } from '@/domain/ink';
import { contextOf } from './browser-photo';

/** Set when the server has a model to ask. See next.config.ts. */
export const readingsAvailable = process.env.HANDWRITING === 'on';

const TIMEOUT_MS = 30_000;

/** Asks our own server, which counts the reading and calls the model. */
export const httpHandwritingReader = (token: () => Promise<string | null>): HandwritingReader => ({
  async read(ink) {
    try {
      const [bearer, body] = await Promise.all([token(), toPng(ink)]);
      if (!bearer) return { status: 'unavailable' };
      const response = await fetch('/api/readings', {
        method: 'POST',
        headers: { authorization: `Bearer ${bearer}`, 'content-type': 'image/png' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 429) return { status: 'limit' };
      return response.ok ? readingFrom(await response.json()) : { status: 'unavailable' };
    } catch {
      return { status: 'unavailable' };
    }
  },
});

const readingFrom = (json: unknown): Reading => {
  const note = typeof json === 'object' && json !== null && 'note' in json ? json.note : undefined;
  if (note === null) return { status: 'unclear' };
  return typeof note === 'string' ? { status: 'read', text: note } : { status: 'unavailable' };
};

const toPng = (image: GrayImage): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const rgba = new Uint8ClampedArray(image.pixels.length * 4);
  image.pixels.forEach((value, i) => rgba.set([value, value, value, 255], i * 4));
  contextOf(canvas).putImageData(new ImageData(rgba, image.width, image.height), 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
  });
};
