import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '@/domain/csv';
import { layoutSheet, MAX_ROWS } from '@/domain/layout';
import { mealRoute } from '@/domain/meal-route';
import { buildList, type ColumnUse, draftList, listAsText, type ListDraft } from '@/domain/own-list';
import { printList } from '@/domain/print-list';
import type { Table } from '@/domain/sheet';

const draftOf = (csv: string): ListDraft => {
  const draft = draftList(parseCsv(csv));
  if ('problem' in draft) throw new Error(draft.problem);
  return draft;
};
const use = (draft: ListDraft, ...uses: ColumnUse[]): ListDraft => ({
  ...draft,
  columns: draft.columns.map((column, i) => ({ ...column, use: uses[i] ?? column.use })),
});
const built = (draft: ListDraft): Table => {
  const list = buildList('Tools', draft);
  if (typeof list === 'string') throw new Error(list);
  return list;
};

describe('reading CSV', () => {
  it.each([
    ['commas', 'a,b\n1,2'],
    ['semicolons, as in much of Europe and Latin America', 'a;b\r\n1;2\r\n'],
    ['tabs', 'a\tb\n1\t2'],
    ['a mark at the start and blank lines', '\uFEFFa,b\n\n1,2\n,\n'],
  ])('understands %s', (_, csv) => {
    expect(parseCsv(csv)).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps commas, quotes and line breaks that are inside quotes', () => {
    expect(parseCsv('name,note\n"Lam, Dorothy","said ""hi""\nand left"')).toEqual([
      ['name', 'note'],
      ['Lam, Dorothy', 'said "hi"\nand left'],
    ]);
  });

  it('reads back whatever it writes', async () => {
    const cell = fc.string({ unit: fc.constantFrom('a', 'é', ',', ';', '"', '\n', ' ', '1') });
    await fc.assert(
      fc.property(fc.array(fc.tuple(cell, cell), { minLength: 1 }), (rows) => {
        const tidy = rows.map((row) => row.map((value) => value.trim())).filter((row) => row.some(Boolean));
        expect(parseCsv(`first,second\r\n${toCsv(rows)}`).slice(1)).toEqual(tidy);
      }),
    );
  });

  it('never writes a formula a spreadsheet would run, and leaves phone numbers alone', () => {
    expect(toCsv([['=HYPERLINK("x")', '@SUM(A1)', '+52 55 1234 5678', '-5']])).toBe(
      `"'=HYPERLINK(""x"")",'@SUM(A1),+52 55 1234 5678,-5\r\n`,
    );
  });
});

describe('somebody’s own list', () => {
  it('guesses what each column is for', () => {
    const { columns } = draftOf('Name,Returned,Remarks,Shelf\nDrill,yes,,B2\nSaw,no,,B3\n');
    expect(columns.map(({ use: guess }) => guess)).toEqual(['context', 'check', 'text', 'context']);
    expect(columns.map(({ canTick }) => canTick)).toEqual([false, true, true, false]);
  });

  it('builds records from the chosen columns, in Spanish too', () => {
    const list = built(
      use(draftOf('Nombre;Entregado;Interno\nRuth;sí;7\n;no;8'), 'context', 'check', 'left-out'),
    );
    expect(list.columns.map(({ title }) => title)).toEqual(['Nombre', 'Entregado']);
    expect(list.rows.map(({ cells }) => Object.values(cells))).toEqual([
      ['Ruth', true],
      ['Row 2', false],
    ]);
  });

  it('says why a list cannot be used', () => {
    expect(draftList(parseCsv('Name,Note'))).toEqual({ problem: 'no-rows' });
    expect(draftList(parseCsv(`Name\n${'a\n'.repeat(101)}`))).toEqual({
      problem: 'too-many-rows',
      rows: 101,
    });
    expect(draftList(parseCsv(`Name\nok\n${'a'.repeat(501)}`))).toEqual({ problem: 'long-row', row: 2 });
    expect(buildList('x', use(draftOf('Name,Shelf\nDrill,B2')))).toBe('nothing-to-write');
    const wide = draftOf(`${'c,'.repeat(9)}c\n${'long text,'.repeat(9)}x`);
    expect(buildList('x', use(wide, ...Array.from({ length: 10 }, () => 'text' as const)))).toBe('too-wide');
  });

  it('always fits the page when it says it does, and prints every row once', async () => {
    const uses = fc.array(fc.constantFrom<ColumnUse>('context', 'check', 'text', 'left-out'), {
      maxLength: 9,
    });
    await fc.assert(
      fc.property(
        uses,
        fc.integer({ min: 1, max: 100 }),
        fc.string({ maxLength: 60 }),
        (picked, count, long) => {
          const all: ColumnUse[] = ['context', ...picked];
          const draft: ListDraft = {
            columns: all.map((kind, i) => ({ title: `C${i}`, use: kind, canTick: true, sample: '' })),
            rows: Array.from({ length: count }, () => all.map(() => long)),
          };
          const list = buildList('Any', draft);
          if (typeof list === 'string') return;
          let id = 0;
          const pages = printList(list, () => `P${++id}`, new Date());
          for (const page of pages) expect(() => layoutSheet(page.table)).not.toThrow();
          expect(pages.flatMap((page) => page.table.rows)).toEqual(list.rows);
          expect(new Set(pages.map((page) => page.id)).size).toBe(Math.ceil(count / MAX_ROWS));
        },
      ),
    );
  });

  it('can bring the example back from its own download', () => {
    const again = built(draftOf(toCsv(listAsText(mealRoute))));
    expect(again.columns.map(({ kind }) => kind)).toEqual([
      'context',
      'context',
      'check',
      'check',
      'context',
    ]);
    expect(listAsText(again)).toEqual(listAsText(mealRoute));
  });
});
