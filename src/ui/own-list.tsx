import { type SyntheticEvent, useId, useState } from 'react';
import {
  buildList,
  type ColumnUse,
  type FileProblem,
  type ListDraft,
  type ListProblem,
  MAX_RECORDS,
  MAX_TITLE,
  pagesFor,
} from '@/domain/own-list';
import type { Table } from '@/domain/sheet';
import { draftFromFile } from '@/infrastructure/csv-file';

interface Props {
  /** What happens to the list that is open now. */
  readonly effect: string;
  readonly busy: boolean;
  readonly onUse: (list: Table) => void;
}

/** Brings in somebody's own spreadsheet. The file is read here and only the chosen columns go on. */
export const OwnList = ({ effect, busy, onUse }: Props) => {
  const [draft, setDraft] = useState<ListDraft | null>(null);
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const id = useId();

  const open = async (file: File): Promise<void> => {
    const result = await draftFromFile(file).catch(() => ({ problem: 'not-text' as const }));
    if ('problem' in result) {
      setDraft(null);
      setProblem(explainFile(result));
      return;
    }
    setProblem('');
    setTitle(file.name.replace(/\.[^.]*$/u, '').slice(0, MAX_TITLE));
    setDraft(result);
  };

  const list = draft && buildList(title, draft);
  const ready = typeof list === 'object' ? list : null;

  const setUse = (at: number, use: ColumnUse): void =>
    setDraft((now) => now && { ...now, columns: now.columns.map((c, i) => (i === at ? { ...c, use } : c)) });

  const submit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (ready && !busy) onUse(ready);
  };

  return (
    <details className="own-list">
      <summary>Use your own list</summary>
      <form onSubmit={submit}>
        <label className="file">
          Choose a CSV file, saved from any spreadsheet
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            aria-describedby={`${id}-privacy`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void open(file);
            }}
          />
        </label>
        <p id={`${id}-privacy`}>
          The file is read on this device. Its first line names the columns, and its first column names each
          row. {effect}
        </p>
        <p role="alert" className="notice">
          {problem}
        </p>
        {draft && (
          <>
            <label className="field">
              Name of the list
              <input
                type="text"
                value={title}
                maxLength={MAX_TITLE}
                autoComplete="off"
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <h3>What is each column for?</h3>
            <div className="uses">
              {draft.columns.map((column, at) => (
                <fieldset key={at}>
                  <legend>{column.title}</legend>
                  <p>{column.sample ? `For example: ${column.sample}` : 'Empty in every row'}</p>
                  {at === 0 ? (
                    <p>Printed. It names each row.</p>
                  ) : (
                    <div className="choices">
                      {USES.filter(({ use }) => use !== 'check' || column.canTick).map(({ use, label }) => (
                        <label key={use}>
                          <input
                            type="radio"
                            name={`${id}-${at}`}
                            checked={column.use === use}
                            onChange={() => setUse(at, use)}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              ))}
            </div>
            <div className="actions">
              <button type="submit" className="primary" aria-disabled={!ready || busy}>
                Use this list
              </button>
              <p role="status">
                {typeof list === 'string'
                  ? LIST_PROBLEMS[list]
                  : `${count(draft.rows.length, 'row')}, ${count(pagesFor(draft.rows.length), 'page')}.`}
              </p>
            </div>
          </>
        )}
      </form>
    </details>
  );
};

const USES: readonly { readonly use: ColumnUse; readonly label: string }[] = [
  { use: 'context', label: 'Print only' },
  { use: 'check', label: 'Tick box' },
  { use: 'text', label: 'Written note' },
  { use: 'left-out', label: 'Leave out' },
];

const LIST_PROBLEMS: Readonly<Record<ListProblem, string>> = {
  'too-wide': 'These columns do not fit across a page. Leave some out.',
  'nothing-to-write':
    'Choose at least one tick box or written note, so there is something to fill in by hand.',
};

const count = (amount: number, word: string): string => `${amount} ${word}${amount === 1 ? '' : 's'}`;

const explainFile = (result: FileProblem | { readonly problem: 'not-text' }): string => {
  switch (result.problem) {
    case 'not-text':
      return 'That is not a CSV file. In your spreadsheet, choose “Save as” or “Download” and pick CSV.';
    case 'no-rows':
      return 'That file needs a first line with the column names, and at least one row below it.';
    case 'too-many-rows':
      return `That file has ${result.rows} rows. A list holds up to ${MAX_RECORDS}, so split it first.`;
    case 'long-row':
      return `Row ${result.row} has too much text for a printed page. Shorten it and choose the file again.`;
  }
};
