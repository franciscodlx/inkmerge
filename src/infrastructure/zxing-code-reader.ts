import { readBarcodes } from 'zxing-wasm/reader';
import type { CodeReader } from '@/application/ports';

/** ZXing compiled to WebAssembly. It runs where the photo is: the picture never leaves the device. */
export const zxingCodeReader: CodeReader = {
  async read(photo) {
    // The library only reads width, height and data; Node has no ImageData to build.
    const results = await readBarcodes(photo as ImageData, {
      formats: ['QRCode'],
      tryHarder: true,
      maxNumberOfSymbols: 16,
    });
    return results
      .filter((result) => result.isValid)
      .map(({ text, position: { topLeft, topRight, bottomRight, bottomLeft } }) => ({
        text,
        corners: [topLeft, topRight, bottomRight, bottomLeft],
      }));
  },
};
