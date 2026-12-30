import { type SyntheticEvent, useId, useState } from 'react';
import {
  buildList,
  type ColumnUse,
  type ListDraft,
  MAX_RECORDS,
  MAX_TITLE,
  pagesFor,
} from '@/domain/own-list';
import type { Table } from '@/domain/sheet';
import { draftFromFile } from '@/infrastructure/csv-file';
import { SILENCE, useSaying, useWords } from './language';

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
  const { ownList: words } = useWords();
  const [problem, setProblem] = useSaying();
  const id = useId();

  const open = async (file: File): Promise<void> => {
    const result = await draftFromFile(file, words).catch(() => ({ problem: 'not-text' as const }));
    if ('problem' in result) {
      setDraft(null);
      setProblem(({ ownList }) => {
        switch (result.problem) {
          case 'not-text':
            return ownList.notText;
          case 'no-rows':
            return ownList.noRows;
          case 'too-many-rows':
            return ownList.tooManyRows(result.rows, MAX_RECORDS);
          case 'long-row':
            return ownList.longRow(result.row);
        }
      });
      return;
    }
    setProblem(SILENCE);
    setTitle(file.name.replace(/\.[^.]*$/u, '').slice(0, MAX_TITLE));
    setDraft(result);
  };

  const list = draft && buildList(title.trim() || words.unnamed, draft);
  const ready = typeof list === 'object' ? list : null;

  const setUse = (at: number, use: ColumnUse): void =>
    setDraft((now) => now && { ...now, columns: now.columns.map((c, i) => (i === at ? { ...c, use } : c)) });

  const submit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (ready && !busy) onUse(ready);
  };

  return (
    <details className="own-list">
      <summary>{words.summary}</summary>
      <form onSubmit={submit}>
        <label className="file">
          {words.choose}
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
          {words.help} {effect}
        </p>
        <p role="alert" className="notice">
          {problem}
        </p>
        {draft && (
          <>
            <label className="field">
              {words.name}
              <input
                type="text"
                value={title}
                maxLength={MAX_TITLE}
                autoComplete="off"
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <h3>{words.columns}</h3>
            <div className="uses">
              {draft.columns.map((column, at) => (
                <fieldset key={at}>
                  <legend>{column.title}</legend>
                  <p>{column.sample ? words.sample(column.sample) : words.empty}</p>
                  {at === 0 ? (
                    <p>{words.first}</p>
                  ) : (
                    <div className="choices">
                      {USES.filter((use) => use !== 'check' || column.canTick).map((use) => (
                        <label key={use}>
                          <input
                            type="radio"
                            name={`${id}-${at}`}
                            checked={column.use === use}
                            onChange={() => setUse(at, use)}
                          />
                          {words.uses[use]}
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              ))}
            </div>
            <div className="actions">
              <button type="submit" className="primary" aria-disabled={!ready || busy}>
                {words.use}
              </button>
              <p role="status">
                {list === 'too-wide' && words.tooWide}
                {list === 'nothing-to-write' && words.nothingToWrite}
                {ready && words.size(draft.rows.length, pagesFor(draft.rows.length))}
              </p>
            </div>
          </>
        )}
      </form>
    </details>
  );
};

const USES: readonly ColumnUse[] = ['context', 'check', 'text', 'left-out'];
