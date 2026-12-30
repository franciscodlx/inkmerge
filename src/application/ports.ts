import type { Point } from '@/domain/geometry';
import type { CellWrite, MovedCell } from '@/domain/cell-write';
import type { CellRef, InkWrite, MergeEntry } from '@/domain/history';
import type { GrayImage } from '@/domain/ink';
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
  /** All the pages of a list, or none. */
  save(sheets: readonly Sheet[]): Promise<void>;
}

export interface RecordBook {
  load(): Promise<Table>;
  /** All or nothing. Cells that no longer hold what a write expected come back, and nothing is written. */
  write(writes: readonly CellWrite[]): Promise<readonly MovedCell[]>;
}

/** Every page that was merged, with the ink behind each change. */
export interface MergeHistory {
  /** Newest first. */
  recent(limit: number): Promise<readonly MergeEntry[]>;
  /** Writes a page's changes and remembers them, or does neither. Answers like `RecordBook.write`. */
  merge(sheetId: string, changes: readonly InkWrite[]): Promise<readonly MovedCell[]>;
  /** Returns the cells that changed again since, which stay. Null when somebody had already undone it. */
  undo(id: string): Promise<readonly CellRef[] | null>;
}

export type Reading =
  | { readonly status: 'read'; readonly text: string }
  | { readonly status: 'unclear' }
  | { readonly status: 'limit' }
  | { readonly status: 'unavailable' };

/** Suggests what a handwritten note says. A person always confirms it. */
export interface HandwritingReader {
  /** Never rejects: a reader that is off, slow or over its limit says so, and the person types the note. */
  read(ink: GrayImage): Promise<Reading>;
}

/** Where a person works: the demo in their browser, or their team's shared records. */
export interface Space {
  readonly id: string;
  readonly records: RecordBook;
  readonly sheets: SheetStore;
  readonly history: MergeHistory;
  /** Null where nothing may leave the browser, as in the demo. */
  readonly handwriting: HandwritingReader | null;
}
