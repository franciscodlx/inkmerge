import type { Point } from '@/domain/geometry';
import type { Sheet } from '@/domain/sheet';

export interface Photo {
  readonly width: number;
  readonly height: number;
  /** RGBA, row by row: the shape of a canvas ImageData. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
}

export interface FoundCode {
  readonly text: string;
  /** Clockwise from the code's own top left, in photo pixels. */
  readonly corners: readonly [Point, Point, Point, Point];
}

export interface CodeReader {
  read(photo: Photo): Promise<readonly FoundCode[]>;
}

export interface SheetStore {
  find(id: string): Promise<Sheet | null>;
  save(sheet: Sheet): Promise<void>;
}
