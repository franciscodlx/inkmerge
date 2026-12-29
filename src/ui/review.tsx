'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { HandwritingReader } from '@/application/ports';
import type { InkedCell } from '@/application/scan-sheet';
import type { CellWrite } from '@/domain/cell-write';
import {
  cellId,
  type Choice,
  type MergeItem,
  openConflicts,
  type PenMark,
  planMerge,
  writesOf,
} from '@/domain/merge';
import { type CellValue, cellOf, type Sheet, type Table, tidy } from '@/domain/sheet';
import { Crop } from './crop';
import { Plies } from './plies';

interface Props {
  readonly sheet: Sheet;
  readonly inked: readonly InkedCell[];
  readonly current: Table;
  readonly busy: boolean;
  readonly handwriting: HandwritingReader | null;
  readonly onMerge: (writes: readonly CellWrite[]) => void;
}

interface Decision {
  readonly choice: Choice;
  readonly pen: CellValue;
  readonly record: CellValue;
}

/** What the reader said about a note that nobody has checked yet. */
type Hint = 'suggested' | 'unclear';

const idOf = (cell: InkedCell): string => cellId({ rowId: cell.rowId, columnKey: cell.column.key });
const show = (value: CellValue): string =>
  value === true ? 'Ticked' : value === false ? 'Empty box' : value || 'Nothing';

export const Review = ({ sheet, inked, current, busy, handwriting, onMerge }: Props) => {
  // A clear tick is read as a tick. Handwriting and faint marks wait for a person.
  const [readings, setReadings] = useState<ReadonlyMap<string, CellValue>>(
    () =>
      new Map(
        inked.map((cell) => [idOf(cell), cell.column.kind === 'check' ? cell.verdict === 'marked' : '']),
      ),
  );
  const latest = useRef(readings);
  useEffect(() => {
    latest.current = readings;
  }, [readings]);
  const [hints, setHints] = useState<ReadonlyMap<string, Hint>>(new Map());
  const [helper, setHelper] = useState({ working: false, message: '' });
  const [decisions, setDecisions] = useState<ReadonlyMap<string, Decision>>(new Map());

  const texts = inked.filter((cell) => cell.column.kind === 'text');
  const blank = texts.filter((cell) => !readings.get(idOf(cell)));
  const unchecked = texts.filter((cell) => hints.get(idOf(cell)) === 'suggested').length;

  const settle = (id: string): void =>
    setHints((now) => new Map([...now].filter(([candidate]) => candidate !== id)));

  const suggest = async (reader: HandwritingReader): Promise<void> => {
    setHelper({ working: true, message: `Reading ${blank.length} ${plural(blank.length, 'note')}…` });
    const answers = await Promise.all(
      blank.map(async (cell) => ({ id: idOf(cell), reading: await reader.read(cell.ink) })),
    );
    const read = new Map(
      answers.flatMap(({ id, reading }) => (reading.status === 'read' ? [[id, reading.text] as const] : [])),
    );
    // Whatever the person typed in the meantime stays. Both maps start from the same page, so they agree.
    const typed = new Set(answers.flatMap(({ id }) => (latest.current.get(id) ? [id] : [])));
    const fresh = answers.filter(({ id }) => !typed.has(id));
    setReadings((now) => {
      const next = new Map(now);
      for (const { id } of fresh) if (read.has(id)) next.set(id, read.get(id) ?? '');
      return next;
    });
    setHints((now) => {
      const next = new Map(now);
      for (const { id, reading } of fresh) {
        if (reading.status === 'read') next.set(id, 'suggested');
        if (reading.status === 'unclear') next.set(id, 'unclear');
      }
      return next;
    });
    const failure = answers.find(({ reading: { status } }) => status === 'limit' || status === 'unavailable');
    setHelper({
      working: false,
      message:
        failure?.reading.status === 'limit'
          ? 'Today’s readings are used up. Type the notes that are left.'
          : failure
            ? 'The handwriting could not be read right now. Type the notes that are left.'
            : `${read.size} of ${answers.length} ${plural(answers.length, 'note')} read. Check each one against its picture.`,
    });
  };

  const marks = inked.flatMap((cell): PenMark[] => {
    // A suggestion is not a reading until somebody has looked at it.
    if (hints.get(idOf(cell)) === 'suggested') return [];
    const value = readings.get(idOf(cell)) ?? '';
    const written = typeof value === 'string' ? tidy(value) : value;
    return written ? [{ rowId: cell.rowId, columnKey: cell.column.key, value: written }] : [];
  });
  const plan = planMerge(sheet, marks, current);
  const items = new Map(plan.items.map((item) => [cellId(item), item]));
  // A choice was made between two values. If either one changed since, the person has to look again.
  const choices = new Map(
    [...decisions].flatMap(([id, { choice, pen, record }]) => {
      const item = items.get(id);
      return item?.outcome === 'conflict' && item.value === pen && item.current === record
        ? [[id, choice] as const]
        : [];
    }),
  );
  const waiting = openConflicts(plan, choices).length;
  const unread = blank.length;
  const writes = waiting === 0 ? writesOf(plan, choices) : [];

  const rows = sheet.table.rows.filter((row) => inked.some((cell) => cell.rowId === row.id));
  const first = sheet.table.columns[0];

  return (
    <div className="review">
      <p>
        {inked.length === 0
          ? 'Nobody wrote on this page, so there is nothing to merge.'
          : `The pen left ${inked.length} ${inked.length === 1 ? 'mark' : 'marks'}. Check each one against its picture.`}
      </p>
      {handwriting && texts.length > 0 && (
        <div className="actions">
          <button
            type="button"
            aria-disabled={helper.working || blank.length === 0}
            onClick={() => {
              if (!helper.working && blank.length > 0) void suggest(handwriting);
            }}
          >
            Read the handwriting
          </button>
          <p>Sends only the pictures of the notes.</p>
          <p role="status">{helper.message}</p>
        </div>
      )}
      <ul className="people">
        {rows.map((row) => {
          const name = first ? (String(cellOf(row, first)).split('\n')[0] ?? row.id) : row.id;
          return (
            <li key={row.id}>
              <h3>{name}</h3>
              {plan.stale
                .filter((stale) => stale.rowId === row.id)
                .map((stale) => (
                  <p key={stale.columnKey} className="stale">
                    The page said “{show(stale.printed)}” for{' '}
                    {sheet.table.columns
                      .find((column) => column.key === stale.columnKey)
                      ?.title.toLowerCase()}
                    . It is now “{show(stale.current)}”.
                  </p>
                ))}
              {inked
                .filter((cell) => cell.rowId === row.id)
                .map((cell) => {
                  const id = idOf(cell);
                  return (
                    <Mark
                      key={id}
                      cell={cell}
                      name={name}
                      reading={readings.get(id) ?? ''}
                      item={items.get(id)}
                      hint={hints.get(id)}
                      choice={choices.get(id)}
                      onRead={(value) => {
                        settle(id);
                        setReadings(new Map(readings).set(id, value));
                      }}
                      onConfirm={() => settle(id)}
                      onChoose={(choice) => {
                        const item = items.get(id);
                        if (item?.outcome !== 'conflict') return;
                        setDecisions(
                          new Map(decisions).set(id, { choice, pen: item.value, record: item.current }),
                        );
                      }}
                    />
                  );
                })}
            </li>
          );
        })}
      </ul>
      {inked.length > 0 && (
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={busy || waiting > 0 || unread > 0 || unchecked > 0}
            onClick={() => onMerge(writes)}
          >
            Merge into the records
          </button>
          <p role="status">
            {unread > 0
              ? `Type what ${unread} handwritten ${unread === 1 ? 'note says' : 'notes say'} to continue.`
              : unchecked > 0
                ? `Check ${unchecked} suggested ${plural(unchecked, 'note')} to continue.`
                : waiting > 0
                  ? `Choose a side for ${waiting} ${waiting === 1 ? 'conflict' : 'conflicts'} to continue.`
                  : `${writes.length} ${writes.length === 1 ? 'change' : 'changes'} ready.`}
          </p>
        </div>
      )}
    </div>
  );
};

interface MarkProps {
  readonly cell: InkedCell;
  readonly name: string;
  readonly reading: CellValue;
  readonly item: MergeItem | undefined;
  readonly hint: Hint | undefined;
  readonly choice: Choice | undefined;
  readonly onConfirm: () => void;
  readonly onRead: (value: CellValue) => void;
  readonly onChoose: (choice: Choice) => void;
}

const Mark = ({ cell, name, reading, item, hint, choice, onRead, onConfirm, onChoose }: MarkProps) => {
  const group = useId();
  const field = useRef<HTMLInputElement>(null);
  const title = cell.column.title;
  return (
    <div className="mark">
      <Crop image={cell.crop} label={`Picture of ${title.toLowerCase()} for ${name}`} />
      <div className="reading">
        {typeof reading === 'boolean' ? (
          <label className="tick">
            <input type="checkbox" checked={reading} onChange={(event) => onRead(event.target.checked)} />
            {title}
            {cell.verdict === 'unsure' && ' (faint mark, please check)'}
          </label>
        ) : (
          <label>
            {title}: what does it say?
            <input
              ref={field}
              type="text"
              className={hint === 'suggested' ? 'suggested' : undefined}
              aria-describedby={hint && `${group}-hint`}
              value={reading}
              autoComplete="off"
              onChange={(event) => onRead(event.target.value)}
            />
          </label>
        )}
        {hint && (
          <div className="hint">
            <p id={`${group}-hint`}>
              {hint === 'suggested'
                ? 'Suggested. Check it against the picture.'
                : 'Could not read it. Type what it says.'}
            </p>
            {hint === 'suggested' && (
              <button
                type="button"
                aria-label={`Looks right: ${title.toLowerCase()} for ${name}`}
                onClick={() => {
                  // This button is about to go away, so leave the keyboard somewhere useful.
                  field.current?.focus();
                  onConfirm();
                }}
              >
                Looks right
              </button>
            )}
          </div>
        )}
        {item && item.outcome !== 'conflict' && <p className="outcome">{OUTCOME[item.outcome]}</p>}
        {item?.outcome === 'conflict' && (
          <fieldset className="conflict">
            <legend>Both sides changed this. Which one is right?</legend>
            <Plies
              plies={[
                { side: 'printed', label: 'The page said', children: show(item.printed) },
                {
                  side: 'pen',
                  label: 'The pen wrote',
                  children: (
                    <label>
                      <input
                        type="radio"
                        name={group}
                        checked={choice === 'pen'}
                        onChange={() => onChoose('pen')}
                      />
                      {show(item.value)}
                    </label>
                  ),
                },
                {
                  side: 'record',
                  label: 'The record says now',
                  children: (
                    <label>
                      <input
                        type="radio"
                        name={group}
                        checked={choice === 'record'}
                        onChange={() => onChoose('record')}
                      />
                      {show(item.current)}
                    </label>
                  ),
                },
              ]}
            />
          </fieldset>
        )}
      </div>
    </div>
  );
};

const plural = (count: number, word: string): string => (count === 1 ? word : `${word}s`);

const OUTCOME = {
  apply: 'Nobody changed this since printing, so the pen wins.',
  already: 'The record already says this.',
  'row-gone': 'This person was removed while the page was out. Nothing will be written.',
} as const;
