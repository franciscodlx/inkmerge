import { type CellValue, cellOf, type Table } from '@/domain/sheet';

interface Props {
  readonly table: Table;
  readonly onEdit: (rowId: string, columnKey: string, value: CellValue) => void;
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
                        onChange={(event) => onEdit(row.id, column.key, event.target.checked)}
                      />
                    ) : (
                      <input
                        type="text"
                        aria-label={label}
                        value={value}
                        autoComplete="off"
                        onChange={(event) => onEdit(row.id, column.key, event.target.value)}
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
