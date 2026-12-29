import type { Point } from '@/domain/geometry';
import type { CellWrite, MovedCell } from '@/domain/cell-write';
import type { Sheet, Table } from '@/domain/sheet';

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

export interface RecordBook {
  load(): Promise<Table>;
  /** All or nothing. Cells that no longer hold what a write expected come back, and nothing is written. */
  write(writes: readonly CellWrite[]): Promise<readonly MovedCell[]>;
}

/** Where a person works: the demo in their browser, or their team's shared records. */
export interface Space {
  readonly id: string;
  readonly records: RecordBook;
  readonly sheets: SheetStore;
}
