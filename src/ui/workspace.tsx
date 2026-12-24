'use client';
import { useEffect, useRef, useState } from 'react';
import type { Photo } from '@/application/ports';
import { type ScanResult, scanSheet } from '@/application/scan-sheet';
import { mealRoute } from '@/domain/meal-route';
import { type CellValue, printSheet, type Sheet, type Table } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import { photoFromFile, prepareCodeReader } from '@/infrastructure/browser-photo';
import { browserSheetStore } from '@/infrastructure/browser-sheet-store';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { RecordsTable } from './records-table';
import { Review } from './review';
import { WritingDesk } from './writing-desk';

type Scan = Extract<ScanResult, { status: 'read' }>;

const edited = (table: Table, rowId: string, columnKey: string, value: CellValue): Table => ({
  ...table,
  rows: table.rows.map((row) =>
    row.id === rowId ? { ...row, cells: { ...row.cells, [columnKey]: value } } : row,
  ),
});

export const Workspace = () => {
  const [table, setTable] = useState(mealRoute);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [scan, setScan] = useState<{ readonly key: number; readonly result: Scan } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(prepareCodeReader, []);
  useEffect(() => {
    if (scan) reviewHeading.current?.focus();
  }, [scan]);

  const issue = async (): Promise<void> => {
    const next = printSheet(table, sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))), new Date());
    await browserSheetStore.save(next);
    setSheet(next);
    setScan(null);
    setMessage(`Page ${next.id} is ready.`);
  };

  const read = async (load: () => Photo | Promise<Photo>): Promise<void> => {
    setBusy(true);
    setScan(null);
    setMessage('Reading the page…');
    try {
      const result = await scanSheet(await load(), zxingCodeReader, browserSheetStore);
      if (result.status === 'read') setScan({ key: Date.now(), result });
      setMessage(explain(result));
    } catch {
      setMessage('That file could not be opened as a picture. Use a JPEG or PNG photo of the page.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section aria-labelledby="records">
        <h2 id="records">1. Print the records</h2>
        <p>This is today’s delivery round. Change anything you like, then make a page for the volunteer.</p>
        <RecordsTable
          table={table}
          onEdit={(rowId, key, value) => setTable((now) => edited(now, rowId, key, value))}
        />
        <div className="actions">
          <button type="button" className="primary" onClick={() => void issue()}>
            Make the page
          </button>
          {sheet && (
            <button type="button" onClick={() => window.print()}>
              Print page {sheet.id}
            </button>
          )}
        </div>
      </section>

      {sheet && (
        <>
          <section aria-labelledby="meanwhile">
            <h2 id="meanwhile">2. The office keeps working</h2>
            <p>
              The page is out on the road and the phone rings. Edit the table above, or let us make two
              changes the volunteer cannot know about.
            </p>
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  setTable((now) =>
                    edited(
                      edited(now, 'r3', 'note', 'Key is with the neighbour'),
                      'r5',
                      'meal',
                      'No nuts, no dairy',
                    ),
                  );
                  setMessage('Changed the note for Ines Carvalho and the meal for Joan Petrie.');
                }}
              >
                Make two office changes
              </button>
            </div>
          </section>

          <section aria-labelledby="return">
            <h2 id="return">3. Bring the page back</h2>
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
            <p>No printer? Write on the page here. It goes through the same reader as a photo.</p>
            <WritingDesk sheet={sheet} busy={busy} onRead={(photo) => void read(() => photo)} />
          </section>
        </>
      )}

      <p className="message" role="status">
        {message}
      </p>

      {scan && (
        <section aria-labelledby="review">
          <h2 id="review" ref={reviewHeading} tabIndex={-1}>
            4. Merge the ink
          </h2>
          <Review
            key={scan.key}
            sheet={scan.result.sheet}
            inked={scan.result.inked}
            current={table}
            onMerge={(merged, written) => {
              setTable(merged);
              setScan(null);
              setMessage(
                `Merged. ${written} ${written === 1 ? 'change' : 'changes'} written to the records.`,
              );
            }}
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
      return `Page ${result.sheetId} was not printed from this device.`;
    case 'not-flat':
      return 'The page is bent or folded, so a mark could land on the wrong person. Lay it flat and take it again.';
  }
};
