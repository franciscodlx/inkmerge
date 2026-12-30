import { prepareZXingModule } from 'zxing-wasm/reader';
import type { Photo } from '@/application/ports';
import type { GrayImage } from '@/domain/ink';
import { PAGE } from '@/domain/layout';

/** Enough for a letter page at 9 pixels per millimetre; more only costs time on an old phone. */
const LONGEST_SIDE = 2400;
export const CANVAS_SCALE = 6;

/** Serve the reader from our own origin instead of the library's default public CDN. */
export const prepareCodeReader = (): void => {
  prepareZXingModule({
    overrides: { locateFile: () => new URL('zxing-wasm/reader/zxing_reader.wasm', import.meta.url).href },
  });
};

export const photoFromFile = async (file: File): Promise<Photo> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = contextOf(canvas);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return photoFromCanvas(canvas);
};

export const photoFromCanvas = (canvas: HTMLCanvasElement): Photo => {
  const { width, height, data } = contextOf(canvas).getImageData(0, 0, canvas.width, canvas.height);
  return { width, height, data };
};

export const drawSheet = async (canvas: HTMLCanvasElement, svg: string): Promise<void> => {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  canvas.width = Math.round(PAGE.width * CANVAS_SCALE);
  canvas.height = Math.round(PAGE.height * CANVAS_SCALE);
  contextOf(canvas).drawImage(image, 0, 0, canvas.width, canvas.height);
};

/** Paints a grey image, on a new canvas unless one is given. */
export const canvasFrom = (
  image: GrayImage,
  canvas = document.createElement('canvas'),
): HTMLCanvasElement => {
  canvas.width = image.width;
  canvas.height = image.height;
  const rgba = new Uint8ClampedArray(image.pixels.length * 4);
  image.pixels.forEach((value, i) => rgba.set([value, value, value, 255], i * 4));
  contextOf(canvas).putImageData(new ImageData(rgba, image.width, image.height), 0, 0);
  return canvas;
};

export const contextOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot draw on a canvas');
  return context;
};
