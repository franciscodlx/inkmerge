'use client';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { Photo, Space } from '@/application/ports';
import { type ScanResult, scanSheet } from '@/application/scan-sheet';
import { type CellWrite, putWrites } from '@/domain/cell-write';
import { pagesFor } from '@/domain/own-list';
import { printList } from '@/domain/print-list';
import { cellOf, type Sheet, type Table } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import { photoFromFile, prepareCodeReader } from '@/infrastructure/browser-photo';
import { downloadCsv } from '@/infrastructure/csv-file';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { OwnList } from './own-list';
import { RecordsTable } from './records-table';
import { Review } from './review';
import { WritingDesk } from './writing-desk';

type Scan = Extract<ScanResult, { status: 'read' }>;

interface Props {
  readonly space: Space;
  /** What to show before the first load, when it is known. */
  readonly initial?: Table;
  /** Said on arrival, when a person's own action brought them to this list. */
  readonly arrival?: string | undefined;
  readonly lists?: ReactNode;
  readonly newListEffect: string;
  /** Resolves to what went wrong, or to null. */
  readonly onNewList: (list: Table) => Promise<string | null>;
  readonly onStartOver?: () => void;
}

const UNREACHABLE = 'The records could not be reached. Check your connection and try again.';

export const Workspace = ({
  space,
  initial,
  arrival,
  lists,
  newListEffect,
  onNewList,
  onStartOver,
}: Props) => {
  const [table, setTable] = useState(initial ?? null);
  const [sheets, setSheets] = useState<readonly Sheet[]>([]);
  const [onDesk, setOnDesk] = useState(0);
  /** Pages that were read and wait to be merged. The first one is on screen. */
  const [scans, setScans] = useState<readonly Scan[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(arrival ?? '');
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const recordsHeading = useRef<HTMLHeadingElement>(null);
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
  const [scan] = scans;
  useEffect(() => {
    if (scan) reviewHeading.current?.focus();
  }, [scan]);
  const loaded = table !== null;
  useEffect(() => {
    // The control the person used is gone, so take the keyboard to what it opened.
    if (loaded && arrival) recordsHeading.current?.focus();
  }, [loaded, arrival]);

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
      const next = printList(now, () => sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))), new Date());
      await space.sheets.save(next);
      setSheets(next);
      setOnDesk(0);
      setScans([]);
      setMessage(next.length === 1 ? `Page ${next[0]?.id} is ready.` : `${next.length} pages are ready.`);
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const read = async (loads: readonly (() => Photo | Promise<Photo>)[]): Promise<void> => {
    setBusy(true);
    setScans([]);
    setMessage(loads.length === 1 ? 'Reading the page…' : `Reading ${loads.length} pictures…`);
    try {
      const found = new Map<string, Scan>();
      const problems: string[] = [];
      // One at a time: a phone could not hold many full photos in memory.
      for (const load of loads) {
        const photo = await Promise.resolve()
          .then(load)
          .catch(() => null);
        const result = photo && (await scanSheet(photo, zxingCodeReader, space.sheets));
        // The same page twice counts once, and the last picture wins.
        if (result?.status === 'read') found.set(result.sheet.id, result);
        else problems.push(result ? explain(result) : NOT_A_PICTURE);
      }
      const pages = [...found.values()].sort((a, b) => numberOf(a.sheet) - numberOf(b.sheet));
      if (pages.length > 0) {
        await refresh();
        setScans(pages);
      }
      setMessage(report(pages, problems, loads.length));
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
      setScans(scans.slice(1));
      const left = scans.length - 1;
      setMessage(
        `Merged. ${writes.length} ${writes.length === 1 ? 'change' : 'changes'} written to the records.${left > 0 ? ` ${left} more to check.` : ''}`,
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

  const addNewList = async (list: Table): Promise<void> => {
    setBusy(true);
    setMessage('Opening your list…');
    const problem = await onNewList(list);
    // When it worked, this list has already made way for the new one.
    if (problem) setMessage(problem);
    setBusy(false);
  };

  const phoneCalls = officeChanges(table);
  const isExample = phoneCalls.length > 0;
  const pages = pagesFor(table.rows.length);
  const sheet = sheets[onDesk];

  return (
    <>
      <section aria-labelledby="records">
        <h2 id="records" ref={recordsHeading} tabIndex={-1}>
          1. Print the records
        </h2>
        <p>
          {isExample
            ? 'This is today’s delivery round. Change anything you like, then make a page for the volunteer.'
            : 'Change anything you like, then make the pages to take along.'}
        </p>
        {lists}
        <RecordsTable table={table} onEdit={(write) => void save([write], 'Saved.')} />
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={() => void issue()}>
            {pages === 1 ? 'Make the page' : `Make ${pages} pages`}
          </button>
          {sheet && (
            <button type="button" onClick={() => window.print()}>
              {sheets.length === 1 ? `Print page ${sheet.id}` : `Print ${sheets.length} pages`}
            </button>
          )}
          <button type="button" onClick={() => downloadCsv(table)}>
            Download as CSV
          </button>
          {onStartOver && (
            <button type="button" onClick={onStartOver}>
              Start the demo over
            </button>
          )}
        </div>
        <OwnList effect={newListEffect} busy={busy} onUse={(list) => void addNewList(list)} />
      </section>

      <section aria-labelledby="return">
        <h2 id="return">2. Bring the page back</h2>
        {sheet && !isExample && (
          <p>Keep editing the table above while the paper is out. Both sides are compared when it returns.</p>
        )}
        {sheet && isExample && (
          <>
            <p>
              The page is out on the road and the phone rings. Edit the table above, or let us make two
              changes the volunteer cannot know about.
            </p>
            <div className="actions">
              <button
                type="button"
                onClick={() =>
                  void save(phoneCalls, 'Changed the note for Ines Carvalho and the meal for Joan Petrie.')
                }
              >
                Make two office changes
              </button>
            </div>
          </>
        )}
        <label className="file">
          Photograph the printed page, or choose pictures of one or more pages
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = '';
              if (files.length > 0) void read(files.map((file) => () => photoFromFile(file)));
            }}
          />
        </label>
        {sheet && (
          <>
            <p>No printer? Write on the page here. It goes through the same reader as a photo.</p>
            {sheets.length > 1 && (
              <label className="pick">
                Page to write on
                <select value={onDesk} onChange={(event) => setOnDesk(Number(event.target.value))}>
                  {sheets.map(({ id }, i) => (
                    <option key={id} value={i}>
                      Page {i + 1} of {sheets.length}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <WritingDesk
              key={sheet.id}
              sheet={sheet}
              busy={busy}
              onRead={(photo) => void read([() => photo])}
            />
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
          {scan.sheet.part && (
            <p>
              Page {scan.sheet.part.number} of {scan.sheet.part.of}
              {scans.length > 1 && `, and ${scans.length - 1} more to check after this one`}.
            </p>
          )}
          <Review
            key={scan.sheet.id}
            sheet={scan.sheet}
            inked={scan.inked}
            current={table}
            busy={busy}
            handwriting={space.handwriting}
            onMerge={(writes) => void merge(writes)}
          />
        </section>
      )}
      {sheets.length > 0 && (
        <div
          className="paper"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: sheets.map(renderSheetSvg).join('') }}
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

const NOT_A_PICTURE = 'That file could not be opened as a picture. Use a JPEG or PNG photo of the page.';

const numberOf = (sheet: Sheet): number => sheet.part?.number ?? 1;

const report = (pages: readonly Scan[], problems: readonly string[], pictures: number): string => {
  const [page] = pages;
  const [problem] = problems;
  if (pictures === 1) return page ? explain(page) : (problem ?? '');
  const read = `Read ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}.`;
  if (!problem) return read;
  return `${read} ${problems.length} of ${pictures} pictures could not be used. ${problem}`;
};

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
      return `Page ${result.sheetId} was not made from this list. Open the list, or the team, that printed it.`;
    case 'not-flat':
      return 'The page is bent or folded, so a mark could land on the wrong person. Lay it flat and take it again.';
  }
};
