import { useState } from 'react';
import type { CellWrite } from '@/domain/cell-write';
import { cellOf, type Table } from '@/domain/sheet';

interface Props {
  readonly table: Table;
  readonly onEdit: (write: CellWrite) => void;
}

export const RecordsTable = ({ table, onEdit }: Props) => (
  <div className="table-wrapper" role="region" aria-labelledby="records-caption" tabIndex={0}>
    <table>
      <caption id="records-caption">{table.title}</caption>
      <thead>
        <tr>
          {table.columns.map((column) => (
            <th key={column.key} scope="col">
              {column.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => {
          const [first, ...rest] = table.columns;
          const who = first ? String(cellOf(row, first)) : row.id;
          const name = who.split('\n')[0] ?? row.id;
          return (
            <tr key={row.id}>
              <th scope="row">
                {name}
                <span>{who.split('\n').slice(1).join(', ')}</span>
              </th>
              {rest.map((column) => {
                const value = cellOf(row, column);
                const label = `${column.title}, ${name}`;
                return (
                  <td key={column.key} data-label={column.title}>
                    {typeof value === 'boolean' ? (
                      <input
                        type="checkbox"
                        aria-label={label}
                        checked={value}
                        onChange={(event) =>
                          onEdit({
                            rowId: row.id,
                            columnKey: column.key,
                            expected: value,
                            value: event.target.checked,
                          })
                        }
                      />
                    ) : (
                      <TextCell
                        label={label}
                        value={value}
                        onSave={(expected, next) =>
                          onEdit({ rowId: row.id, columnKey: column.key, expected, value: next })
                        }
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

interface TextCellProps {
  readonly label: string;
  readonly value: string;
  readonly onSave: (expected: string, next: string) => void;
}

/** Saves when the person leaves the field. It remembers what the field said when they started typing. */
const TextCell = ({ label, value, onSave }: TextCellProps) => {
  const [draft, setDraft] = useState<{ readonly from: string; readonly text: string } | null>(null);
  const save = (): void => {
    if (draft && draft.text !== draft.from) onSave(draft.from, draft.text);
    setDraft(null);
  };
  return (
    <input
      type="text"
      aria-label={label}
      value={draft?.text ?? value}
      autoComplete="off"
      maxLength={500}
      onChange={(event) => setDraft({ from: draft?.from ?? value, text: event.target.value })}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') save();
      }}
    />
  );
};
