'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photo, Space } from '@/application/ports';
import { type ScanResult, scanSheet } from '@/application/scan-sheet';
import { type CellWrite, putWrites } from '@/domain/cell-write';
import { cellOf, printSheet, type Sheet, type Table } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import { photoFromFile, prepareCodeReader } from '@/infrastructure/browser-photo';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { RecordsTable } from './records-table';
import { Review } from './review';
import { WritingDesk } from './writing-desk';

type Scan = Extract<ScanResult, { status: 'read' }>;

interface Props {
  readonly space: Space;
  /** What to show before the first load, when it is known. */
  readonly initial?: Table;
  readonly onStartOver?: () => void;
}

const UNREACHABLE = 'The records could not be reached. Check your connection and try again.';

export const Workspace = ({ space, initial, onStartOver }: Props) => {
  const [table, setTable] = useState(initial ?? null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [scan, setScan] = useState<{ readonly key: number; readonly result: Scan } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  /** Reads and writes take turns, so a slow answer never paints over a newer change. */
  const inTurn = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const turn = queue.current.then(work);
    queue.current = turn.catch(() => undefined);
    return turn;
  }, []);

  const refresh = useCallback(
    () =>
      inTurn(async () => {
        const now = await space.records.load();
        setTable(now);
        return now;
      }),
    [inTurn, space],
  );

  useEffect(prepareCodeReader, []);
  useEffect(() => {
    const show = (): void => {
      if (document.visibilityState === 'visible') refresh().catch(() => setMessage(UNREACHABLE));
    };
    show();
    // Teammates change the same records: look again whenever this window comes back.
    document.addEventListener('visibilitychange', show);
    window.addEventListener('focus', show);
    return () => {
      document.removeEventListener('visibilitychange', show);
      window.removeEventListener('focus', show);
    };
  }, [refresh]);
  useEffect(() => {
    if (scan) reviewHeading.current?.focus();
  }, [scan]);

  const save = async (writes: readonly CellWrite[], saved: string): Promise<void> => {
    setTable((now) => now && putWrites(now, writes));
    try {
      const moved = await inTurn(async () => {
        const cells = await space.records.write(writes);
        if (cells.length === 0) setTable((now) => now && putWrites(now, writes));
        return cells;
      });
      if (moved.length === 0) {
        setMessage(saved);
        return;
      }
      await refresh();
      setMessage(
        'Someone else changed that first, so yours was not saved. The table shows what it says now.',
      );
    } catch {
      setMessage('Your change was not saved. Check your connection and try again.');
      await refresh().catch(() => undefined);
    }
  };

  const issue = async (): Promise<void> => {
    setBusy(true);
    try {
      // Print what the records say now, not what this window last saw.
      const now = await refresh();
      const next = printSheet(now, sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))), new Date());
      await space.sheets.save(next);
      setSheet(next);
      setScan(null);
      setMessage(`Page ${next.id} is ready.`);
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const read = async (load: () => Photo | Promise<Photo>): Promise<void> => {
    setBusy(true);
    setScan(null);
    setMessage('Reading the page…');
    try {
      const photo = await Promise.resolve()
        .then(load)
        .catch(() => null);
      if (!photo) {
        setMessage('That file could not be opened as a picture. Use a JPEG or PNG photo of the page.');
        return;
      }
      const result = await scanSheet(photo, zxingCodeReader, space.sheets);
      if (result.status === 'read') {
        await refresh();
        setScan({ key: Date.now(), result });
      }
      setMessage(explain(result));
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const merge = async (writes: readonly CellWrite[]): Promise<void> => {
    setBusy(true);
    try {
      const moved = await inTurn(() => space.records.write(writes));
      await refresh();
      if (moved.length > 0) {
        setMessage('The records changed while you were checking. Nothing was written yet: look again.');
        return;
      }
      setScan(null);
      setMessage(
        `Merged. ${writes.length} ${writes.length === 1 ? 'change' : 'changes'} written to the records.`,
      );
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  if (!table) {
    return (
      <section aria-label="Records">
        <p role="status">{message || 'Loading the records…'}</p>
        {message && (
          <button type="button" onClick={() => void refresh().catch(() => setMessage(UNREACHABLE))}>
            Try again
          </button>
        )}
      </section>
    );
  }

  return (
    <>
      <section aria-labelledby="records">
        <h2 id="records">1. Print the records</h2>
        <p>This is today’s delivery round. Change anything you like, then make a page for the volunteer.</p>
        <RecordsTable table={table} onEdit={(write) => void save([write], 'Saved.')} />
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={() => void issue()}>
            Make the page
          </button>
          {sheet && (
            <button type="button" onClick={() => window.print()}>
              Print page {sheet.id}
            </button>
          )}
          {onStartOver && (
            <button type="button" onClick={onStartOver}>
              Start the demo over
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="return">
        <h2 id="return">2. Bring the page back</h2>
        {sheet && (
          <>
            <p>
              The page is out on the road and the phone rings. Edit the table above, or let us make two
              changes the volunteer cannot know about.
            </p>
            <div className="actions">
              <button
                type="button"
                onClick={() =>
                  void save(
                    officeChanges(table),
                    'Changed the note for Ines Carvalho and the meal for Joan Petrie.',
                  )
                }
              >
                Make two office changes
              </button>
            </div>
          </>
        )}
        <label className="file">
          Photograph the printed page, or choose a picture of it
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void read(() => photoFromFile(file));
            }}
          />
        </label>
        {sheet && (
          <>
            <p>No printer? Write on the page here. It goes through the same reader as a photo.</p>
            <WritingDesk sheet={sheet} busy={busy} onRead={(photo) => void read(() => photo)} />
          </>
        )}
      </section>

      <p className="message" role="status">
        {message}
      </p>

      {scan && (
        <section aria-labelledby="review">
          <h2 id="review" ref={reviewHeading} tabIndex={-1}>
            3. Merge the ink
          </h2>
          <Review
            key={scan.key}
            sheet={scan.result.sheet}
            inked={scan.result.inked}
            current={table}
            busy={busy}
            handwriting={space.handwriting}
            onMerge={(writes) => void merge(writes)}
          />
        </section>
      )}
      {sheet && (
        <div
          className="paper"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: renderSheetSvg(sheet) }}
        />
      )}
    </>
  );
};

/** The phone calls of the example round. */
const officeChanges = (table: Table): readonly CellWrite[] =>
  (
    [
      ['r3', 'note', 'Key is with the neighbour'],
      ['r5', 'meal', 'No nuts, no dairy'],
    ] as const
  ).flatMap(([rowId, columnKey, value]) => {
    const row = table.rows.find((candidate) => candidate.id === rowId);
    const column = table.columns.find((candidate) => candidate.key === columnKey);
    return row && column ? [{ rowId, columnKey, expected: cellOf(row, column), value }] : [];
  });

const CORNER_NAMES = { A: 'top left', B: 'top right', C: 'bottom right', D: 'bottom left' } as const;

const explain = (result: ScanResult): string => {
  switch (result.status) {
    case 'read':
      return `Read page ${result.sheet.id}.`;
    case 'no-markers':
      return 'No Inkmerge page in this picture. Fit the whole page in the frame, with its square codes in the corners.';
    case 'too-few-markers':
      return `Take it again with these corners in view: ${result.missing.map((corner) => CORNER_NAMES[corner]).join(', ')}.`;
    case 'several-sheets':
      return 'There is more than one page in this picture. Photograph them one at a time.';
    case 'unknown-sheet':
      return `Page ${result.sheetId} was not made here. If a team printed it, sign in and pick that team.`;
    case 'not-flat':
      return 'The page is bent or folded, so a mark could land on the wrong person. Lay it flat and take it again.';
  }
};
