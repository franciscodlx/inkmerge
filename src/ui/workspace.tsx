'use client';
import { type ReactNode, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { Photo, Space } from '@/application/ports';
import { type ScanResult, scanSheet } from '@/application/scan-sheet';
import { type CellWrite, putWrites } from '@/domain/cell-write';
import { pagesFor } from '@/domain/own-list';
import { printList } from '@/domain/print-list';
import type { MergeEntry } from '@/domain/history';
import { cellOf, type Sheet, type Table } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import { photoFromFile, prepareCodeReader } from '@/infrastructure/browser-photo';
import { downloadCsv } from '@/infrastructure/csv-file';
import { inkPicture } from '@/infrastructure/ink-picture';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { cellNames, History } from './history';
import { type Say, SILENCE, useSaying, useWords } from './language';
import { OwnList } from './own-list';
import { PhonePanel } from './phone-panel';
import { RecordsTable } from './records-table';
import { Review } from './review';
import type { Words } from './words/en';
import { WritingDesk } from './writing-desk';

type Scan = Extract<ScanResult, { status: 'read' }>;

/** A page as it was made. Its drawing does not follow the language afterwards: paper cannot. */
interface Issued {
  readonly sheet: Sheet;
  readonly svg: string;
}

interface Props {
  readonly space: Space;
  /** What to show before the first load, when it is known. */
  readonly initial?: Table;
  /** A page made on another device, to start with. */
  readonly page?: Sheet | undefined;
  /** Said on arrival, when a person's own action brought them to this list. */
  readonly arrival?: Say | undefined;
  readonly lists?: ReactNode;
  /** One person's demo, kept in this browser. */
  readonly solo?: boolean;
  readonly newListEffect: string;
  /** Resolves to what went wrong, or to null. */
  readonly onNewList: (list: Table) => Promise<Say | null>;
  readonly onStartOver?: () => void;
}

const UNREACHABLE: Say = (words) => words.unreachable;

/** False in the page as the server sent it: there, a click would be lost without a word. */
const neverChanges = () => () => undefined;

export const Workspace = ({
  space,
  initial,
  page,
  arrival,
  lists,
  solo = false,
  newListEffect,
  onNewList,
  onStartOver,
}: Props) => {
  const words = useWords();
  const [table, setTable] = useState(initial ?? null);
  const [sheets, setSheets] = useState<readonly Issued[]>(() =>
    page ? [{ sheet: page, svg: renderSheetSvg(page, words.paper) }] : [],
  );
  const [onDesk, setOnDesk] = useState(0);
  /** Pages that were read and wait to be merged. The first one is on screen. */
  const [scans, setScans] = useState<readonly Scan[]>([]);
  const awake = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
  const [toPhone, setToPhone] = useState(false);
  const phonePanel = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useSaying(arrival);
  const [revision, setRevision] = useState(0);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  const returnHeading = useRef<HTMLHeadingElement>(null);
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
        setRevision((count) => count + 1);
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
  }, [refresh, setMessage]);
  const [scan] = scans;
  useEffect(() => {
    if (scan) reviewHeading.current?.focus();
  }, [scan]);
  const loaded = table !== null;
  useEffect(() => {
    // The control the person used is gone, so take the keyboard to what it opened.
    if (loaded && arrival) (page ? returnHeading : recordsHeading).current?.focus();
  }, [loaded, arrival, page]);

  const save = async (writes: readonly CellWrite[], saved: Say): Promise<void> => {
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
      setMessage(({ records }) => records.movedFirst);
    } catch {
      setMessage(({ records }) => records.notSaved);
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
      setSheets(next.map((sheet) => ({ sheet, svg: renderSheetSvg(sheet, words.paper) })));
      setOnDesk(0);
      setScans([]);
      setMessage(({ records }) => records.ready(next.length, next[0]?.id ?? ''));
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const read = async (loads: readonly (() => Photo | Promise<Photo>)[]): Promise<void> => {
    setBusy(true);
    setScans([]);
    setMessage(({ back }) => back.reading(loads.length));
    try {
      const found = new Map<string, Scan>();
      const problems: Say[] = [];
      // One at a time: a phone could not hold many full photos in memory.
      for (const load of loads) {
        const photo = await Promise.resolve()
          .then(load)
          .catch(() => null);
        const result = photo && (await scanSheet(photo, zxingCodeReader, space.sheets));
        // The same page twice counts once, and the last picture wins.
        if (result?.status === 'read') found.set(result.sheet.id, result);
        else problems.push(({ back }) => (result ? explain(result, back) : back.notAPicture));
      }
      const pages = [...found.values()].sort((a, b) => numberOf(a.sheet) - numberOf(b.sheet));
      if (pages.length > 0) {
        await refresh();
        setScans(pages);
      }
      setMessage((now) => report(now, pages, problems, loads.length));
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const merge = async ({ sheet, inked }: Scan, writes: readonly CellWrite[]): Promise<void> => {
    setBusy(true);
    const changes = writes.map((write) => {
      const cell = inked.find(({ rowId, column }) => rowId === write.rowId && column.key === write.columnKey);
      return { ...write, ink: cell ? inkPicture(cell.ink) : null };
    });
    try {
      const moved = await inTurn(() => space.history.merge(sheet.id, changes));
      await refresh();
      if (moved.length > 0) {
        setMessage(({ review }) => review.movedMeanwhile);
        return;
      }
      setScans(scans.slice(1));
      const left = scans.length - 1;
      setMessage(({ review }) => review.merged(writes.length, left));
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  const undo = async ({ id, changes }: MergeEntry): Promise<void> => {
    setBusy(true);
    try {
      const kept = await inTurn(() => space.history.undo(id));
      const now = await refresh();
      setMessage(({ history }) => {
        if (!kept) return history.already;
        const undone = history.undone(changes.length - kept.length, changes.length);
        return kept.length === 0 ? undone : `${undone} ${history.kept(cellNames(now, kept), kept.length)}`;
      });
    } catch {
      setMessage(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };

  if (!table) {
    return (
      <section aria-label={words.records.label}>
        <p role="status">{message || words.records.loading}</p>
        {message && (
          <button type="button" onClick={() => void refresh().catch(() => setMessage(UNREACHABLE))}>
            {words.records.tryAgain}
          </button>
        )}
      </section>
    );
  }

  const addNewList = async (list: Table): Promise<void> => {
    setBusy(true);
    setMessage(({ lists: say }) => say.opening);
    const problem = await onNewList(list);
    // When it worked, this list has already made way for the new one.
    if (problem) setMessage(problem);
    setBusy(false);
  };

  const phoneCalls = officeChanges(table);
  const isExample = phoneCalls.length > 0;
  const pages = pagesFor(table.rows.length);
  const issued = sheets[onDesk];
  const sheet = issued?.sheet;
  const picker = sheets.length > 1 && (
    <label className="pick">
      {words.back.pickPage}
      <select value={onDesk} onChange={(event) => setOnDesk(Number(event.target.value))}>
        {sheets.map(({ sheet: { id } }, i) => (
          <option key={id} value={i}>
            {words.back.pageOf(i + 1, sheets.length)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <section aria-labelledby="records">
        <h2 id="records" ref={recordsHeading} tabIndex={-1}>
          {words.records.heading}
        </h2>
        <p>{isExample ? words.records.exampleLead : words.records.lead}</p>
        {lists}
        <RecordsTable table={table} onEdit={(write) => void save([write], ({ records }) => records.saved)} />
        <div className="actions">
          <button type="button" className="primary" disabled={busy || !awake} onClick={() => void issue()}>
            {words.records.make(pages)}
          </button>
          {sheet && (
            <button type="button" onClick={() => window.print()}>
              {words.records.print(sheets.length, sheet.id)}
            </button>
          )}
          {solo && sheet && (
            <button
              type="button"
              aria-expanded={toPhone}
              aria-controls={toPhone ? phonePanel : undefined}
              onClick={() => setToPhone(!toPhone)}
            >
              {words.phone.open}
            </button>
          )}
          <button type="button" onClick={() => downloadCsv(table, words.ownList)}>
            {words.records.download}
          </button>
          {onStartOver && (
            <button type="button" onClick={onStartOver}>
              {words.records.startOver}
            </button>
          )}
        </div>
        {solo && toPhone && sheet && <PhonePanel id={phonePanel} sheet={sheet} picker={picker} />}
        <OwnList effect={newListEffect} busy={busy} onUse={(list) => void addNewList(list)} />
      </section>

      <section aria-labelledby="return">
        <h2 id="return" ref={returnHeading} tabIndex={-1}>
          {words.back.heading}
        </h2>
        {sheet && !isExample && <p>{words.back.lead}</p>}
        {sheet && isExample && (
          <>
            <p>{words.back.exampleLead}</p>
            <div className="actions">
              <button type="button" onClick={() => void save(phoneCalls, ({ back }) => back.officeDone)}>
                {words.back.office}
              </button>
            </div>
          </>
        )}
        <label className="file">
          {words.back.photo}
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
        {issued && (
          <>
            <p>{words.back.noPrinter}</p>
            {picker}
            <WritingDesk
              key={issued.sheet.id}
              sheet={issued.sheet}
              svg={issued.svg}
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
            {words.review.heading}
          </h2>
          {scan.sheet.part && (
            <p>{words.review.place(scan.sheet.part.number, scan.sheet.part.of, scans.length - 1)}</p>
          )}
          <Review
            key={scan.sheet.id}
            sheet={scan.sheet}
            inked={scan.inked}
            current={table}
            busy={busy}
            handwriting={space.handwriting}
            shared={!solo}
            onMerge={(writes) => void merge(scan, writes)}
          />
        </section>
      )}
      <History
        history={space.history}
        table={table}
        revision={revision}
        solo={solo}
        busy={busy}
        onUndo={undo}
      />
      {sheets.length > 0 && (
        <div
          className="paper"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: sheets.map(({ svg }) => svg).join('') }}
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

const numberOf = (sheet: Sheet): number => sheet.part?.number ?? 1;

const report = (words: Words, pages: readonly Scan[], problems: readonly Say[], pictures: number): string => {
  const [page] = pages;
  const problem = (problems[0] ?? SILENCE)(words);
  if (pictures === 1) return page ? explain(page, words.back) : problem;
  const read = words.back.readMany(pages.length);
  return problem ? `${read} ${words.back.unusable(problems.length, pictures)} ${problem}` : read;
};

const explain = (result: ScanResult, words: Words['back']): string => {
  switch (result.status) {
    case 'read':
      return words.read(result.sheet.id);
    case 'no-markers':
      return words.noMarkers;
    case 'too-few-markers':
      return words.missing(result.missing.map((corner) => words.corners[corner]).join(', '));
    case 'several-sheets':
      return words.several;
    case 'unknown-sheet':
      return words.unknown(result.sheetId);
    case 'not-flat':
      return words.notFlat;
  }
};
