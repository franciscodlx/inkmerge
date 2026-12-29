'use client';
import { useId, useState } from 'react';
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
  readonly onMerge: (writes: readonly CellWrite[]) => void;
}

interface Decision {
  readonly choice: Choice;
  readonly pen: CellValue;
  readonly record: CellValue;
}

const idOf = (cell: InkedCell): string => cellId({ rowId: cell.rowId, columnKey: cell.column.key });
const show = (value: CellValue): string =>
  value === true ? 'Ticked' : value === false ? 'Empty box' : value || 'Nothing';

export const Review = ({ sheet, inked, current, busy, onMerge }: Props) => {
  // A clear tick is read as a tick. Handwriting and faint marks wait for a person.
  const [readings, setReadings] = useState<ReadonlyMap<string, CellValue>>(
    () =>
      new Map(
        inked.map((cell) => [idOf(cell), cell.column.kind === 'check' ? cell.verdict === 'marked' : '']),
      ),
  );
  const [decisions, setDecisions] = useState<ReadonlyMap<string, Decision>>(new Map());

  const marks = inked.flatMap((cell): PenMark[] => {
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
  const unread = inked.filter((cell) => cell.column.kind === 'text' && !readings.get(idOf(cell))).length;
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
                      choice={choices.get(id)}
                      onRead={(value) => setReadings(new Map(readings).set(id, value))}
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
            disabled={busy || waiting > 0 || unread > 0}
            onClick={() => onMerge(writes)}
          >
            Merge into the records
          </button>
          <p role="status">
            {unread > 0
              ? `Type what ${unread} handwritten ${unread === 1 ? 'note says' : 'notes say'} to continue.`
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
  readonly choice: Choice | undefined;
  readonly onRead: (value: CellValue) => void;
  readonly onChoose: (choice: Choice) => void;
}

const Mark = ({ cell, name, reading, item, choice, onRead, onChoose }: MarkProps) => {
  const group = useId();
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
              type="text"
              value={reading}
              autoComplete="off"
              onChange={(event) => onRead(event.target.value)}
            />
          </label>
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

const OUTCOME = {
  apply: 'Nobody changed this since printing, so the pen wins.',
  already: 'The record already says this.',
  'row-gone': 'This person was removed while the page was out. Nothing will be written.',
} as const;
