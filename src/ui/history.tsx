import { useEffect, useId, useRef, useState } from 'react';
import type { MergeHistory } from '@/application/ports';
import { type CellRef, type InkWrite, type MergeEntry, MERGES_KEPT } from '@/domain/history';
import { type CellValue, cellOf, type Table } from '@/domain/sheet';
import { useLanguage, useWords } from './language';
import type { Words } from './words/en';

const PAGE_OF_HISTORY = 10;

interface Props {
  readonly history: MergeHistory;
  readonly table: Table;
  /** Goes up whenever the records were read again, so the history follows them. */
  readonly revision: number;
  /** One person's demo, where every merge is theirs. */
  readonly solo: boolean;
  readonly busy: boolean;
  readonly onUndo: (entry: MergeEntry) => Promise<void>;
}

/** What came back from paper, with the ink that proves it. Nothing is fetched until somebody opens it. */
export const History = ({ history, table, revision, solo, busy, onUndo }: Props) => {
  const words = useWords();
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE_OF_HISTORY);
  const [entries, setEntries] = useState<readonly MergeEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stale = false;
    history.recent(limit).then(
      (recent) => {
        if (stale) return;
        setEntries(recent);
        setFailed(false);
      },
      () => {
        if (!stale) setFailed(true);
      },
    );
    return () => {
      stale = true;
    };
  }, [history, limit, open, revision]);

  return (
    <section aria-label={words.history.summary}>
      <details className="history" onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>{words.history.summary}</summary>
        <p>{words.history.help}</p>
        {failed && (
          <p role="alert" className="notice">
            {words.unreachable}
          </p>
        )}
        {!failed && entries === null && <p>{words.history.loading}</p>}
        {entries?.length === 0 && <p>{words.history.empty}</p>}
        {entries && entries.length > 0 && (
          <ol className="merges">
            {entries.map((entry) => (
              <Merge key={entry.id} entry={entry} table={table} solo={solo} busy={busy} onUndo={onUndo} />
            ))}
          </ol>
        )}
        {entries?.length === limit && limit < MERGES_KEPT && (
          <button type="button" onClick={() => setLimit(MERGES_KEPT)}>
            {words.history.older}
          </button>
        )}
      </details>
    </section>
  );
};

interface MergeProps extends Pick<Props, 'table' | 'solo' | 'busy' | 'onUndo'> {
  readonly entry: MergeEntry;
}

const Merge = ({ entry, table, solo, busy, onUndo }: MergeProps) => {
  const words = useWords();
  const language = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const when = (iso: string): string =>
    new Date(iso).toLocaleString(language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
    });
  const who = (name: string | null): string => name ?? (solo ? words.history.you : words.history.someone);
  const { undone } = entry;
  return (
    <li>
      <h3 id={headingId} ref={heading} tabIndex={-1}>
        {words.history.page(entry.sheetId)}
      </h3>
      <p>
        <time dateTime={entry.mergedAt}>{when(entry.mergedAt)}</time>, {words.history.by(who(entry.by))}
      </p>
      <ul>
        {entry.changes.map((change) => (
          <Change key={`${change.rowId}/${change.columnKey}`} change={change} table={table} />
        ))}
      </ul>
      {undone ? (
        <p>
          {words.history.undoneBy(who(undone.by), when(undone.at))}{' '}
          {undone.kept.length > 0 && words.history.kept(cellNames(table, undone.kept), undone.kept.length)}
        </p>
      ) : (
        <div className="actions">
          <p>{words.history.changes(entry.changes.length)}</p>
          <button
            type="button"
            aria-disabled={busy}
            aria-describedby={headingId}
            onClick={() => {
              if (busy) return;
              // The button goes away once it is undone, so leave the keyboard on its merge.
              void onUndo(entry).then(() => heading.current?.focus());
            }}
          >
            {words.history.undo}
          </button>
        </div>
      )}
    </li>
  );
};

const Change = ({ change, table }: { readonly change: InkWrite; readonly table: Table }) => {
  const words = useWords();
  const { name, column } = cellName(table, change);
  return (
    <li className="change">
      {change.ink && (
        <div className="ink">
          <img src={change.ink} alt={words.history.ink(column, name)} />
        </div>
      )}
      <div>
        <p>
          <strong>{name}</strong>, {column}
        </p>
        <dl>
          <dt>{words.history.before}</dt>
          <dd>{showValue(change.expected, words)}</dd>
          <dt>{words.history.now}</dt>
          <dd>{showValue(change.value, words)}</dd>
        </dl>
      </div>
    </li>
  );
};

export const showValue = (value: CellValue, { review }: Words): string =>
  value === true ? review.ticked : value === false ? review.unticked : value || review.blank;

const cellName = (table: Table, { rowId, columnKey }: CellRef): { name: string; column: string } => {
  const row = table.rows.find(({ id }) => id === rowId);
  const [first] = table.columns;
  return {
    name: (row && first && String(cellOf(row, first)).split('\n')[0]) || rowId,
    column: table.columns.find(({ key }) => key === columnKey)?.title ?? columnKey,
  };
};

export const cellNames = (table: Table, cells: readonly CellRef[]): string =>
  cells
    .map((cell) => cellName(table, cell))
    .map(({ name, column }) => `${name} (${column})`)
    .join(', ');
