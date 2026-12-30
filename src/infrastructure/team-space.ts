import type { Space } from '@/application/ports';
import type { MovedCell } from '@/domain/cell-write';
import type { Table } from '@/domain/sheet';
import type { Backend } from './backend';
import { httpHandwritingReader, readingsAvailable } from './http-handwriting-reader';
import { cellValueOf, parseColumns, parseMerge, parseRow, parseSheet } from './sheet-json';

export interface Team {
  readonly id: string;
  readonly name: string;
  readonly inviteCode: string;
  /** Newest first. There is always at least one. */
  readonly lists: readonly TeamList[];
}

export interface TeamList {
  readonly id: string;
  readonly title: string;
}

/** Row-level security already limits this to the teams of whoever is signed in. */
export const listTeams = async (backend: Backend): Promise<readonly Team[]> => {
  const { data, error } = await backend
    .from('teams')
    .select('id, name, invite_code, rounds(id, title)')
    .order('created_at')
    .order('created_at', { referencedTable: 'rounds', ascending: false });
  if (error) throw new BackendError(error);
  return data.map(({ id, name, invite_code: inviteCode, rounds: lists }) => ({
    id,
    name,
    inviteCode,
    lists,
  }));
};

/** Starts a team with a round to work on. Returns the team's id. */
export const createTeam = async (backend: Backend, name: string, round: Table): Promise<string> => {
  const { data, error } = await backend.rpc('create_team', {
    team_name: name,
    round_title: round.title,
    round_columns: toJson(round.columns),
    round_rows: toJson(round.rows),
  });
  if (error) throw new BackendError(error);
  return data;
};

/** Adds a list next to the ones the team has. Returns the list's id. */
export const addList = async (backend: Backend, teamId: string, list: Table): Promise<string> => {
  const { data, error } = await backend.rpc('add_list', {
    target_team: teamId,
    list_title: list.title,
    list_columns: toJson(list.columns),
    list_rows: toJson(list.rows),
  });
  if (error) throw new BackendError(error);
  return data;
};

/** Returns null when no team has this invitation. */
export const joinTeam = async (backend: Backend, inviteCode: string): Promise<string | null> => {
  const { data, error } = await backend.rpc('join_team', { code: inviteCode });
  if (error) throw new BackendError(error);
  return data;
};

/** One of a team's lists and the pages printed from it. */
export const teamSpace = (backend: Backend, teamId: string, listId: string): Space => ({
  id: listId,
  handwriting: readingsAvailable ? httpHandwritingReader(() => accessToken(backend)) : null,
  records: {
    async load() {
      const { data, error } = await backend
        .from('rounds')
        .select('title, columns, records(id, cells)')
        .eq('id', listId)
        .order('position', { referencedTable: 'records' })
        .single();
      if (error) throw new BackendError(error);
      return { title: data.title, columns: parseColumns(data.columns), rows: data.records.map(parseRow) };
    },
    async write(writes) {
      if (writes.length === 0) return [];
      const { data, error } = await backend.rpc('write_cells', {
        target_round: listId,
        writes: toJson(writes),
      });
      if (error) throw new BackendError(error);
      return data.map(movedCell);
    },
  },
  history: {
    async recent(limit) {
      const { data, error } = await backend
        .from('merges')
        .select('id, sheet_id, merged_at, merged_by, changes, undone_at, undone_by, kept')
        .eq('round_id', listId)
        .order('merged_at', { ascending: false })
        .limit(limit);
      if (error) throw new BackendError(error);
      return data.map((merge) =>
        parseMerge({
          id: merge.id,
          sheetId: merge.sheet_id,
          mergedAt: merge.merged_at,
          by: merge.merged_by,
          changes: merge.changes,
          undone:
            merge.undone_at === null ? null : { at: merge.undone_at, by: merge.undone_by, kept: merge.kept },
        }),
      );
    },
    async merge(sheetId, changes) {
      if (changes.length === 0) return [];
      const { data, error } = await backend.rpc('merge_page', {
        target_round: listId,
        page: sheetId,
        changes: toJson(changes),
      });
      if (error) throw new BackendError(error);
      return data.map(movedCell);
    },
    async undo(id) {
      const { data, error } = await backend.rpc('undo_merge', { target_merge: id });
      if (error?.hint === 'already-undone') return null;
      if (error) throw new BackendError(error);
      return data.map((cell) => ({ rowId: cell.row_id, columnKey: cell.column_key }));
    },
  },
  sheets: {
    async find(id) {
      // Only this list's pages: every list calls its rows r1, r2…, so another list's page would land on the wrong people.
      const { data, error } = await backend
        .from('sheets')
        .select('printed')
        .eq('id', id)
        .eq('round_id', listId)
        .maybeSingle();
      if (error) throw new BackendError(error);
      return data ? parseSheet(data.printed) : null;
    },
    async save(sheets) {
      const { error } = await backend.from('sheets').insert(
        sheets.map((sheet) => ({
          id: sheet.id,
          round_id: listId,
          team_id: teamId,
          printed_at: sheet.printedAt,
          printed: toJson(sheet),
        })),
      );
      if (error) throw new BackendError(error);
    },
  },
});

const movedCell = (cell: {
  readonly row_id: string;
  readonly column_key: string;
  readonly current_value: unknown;
}): MovedCell => ({
  rowId: cell.row_id,
  columnKey: cell.column_key,
  current: cell.current_value === null ? null : cellValueOf(cell.current_value),
});

const accessToken = async (backend: Backend): Promise<string | null> => {
  const { data } = await backend.auth.getSession();
  return data.session?.access_token ?? null;
};

export class BackendError extends Error {
  readonly code: string;
  readonly hint: string | null;
  constructor({ message, code, hint }: { message: string; code: string; hint?: string | null }) {
    super(message);
    this.name = 'BackendError';
    this.code = code;
    this.hint = hint ?? null;
  }
}

type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** The generated types want mutable, index-signed JSON; the domain's types are readonly. Same bytes. */
const toJson = (value: unknown): Json => value as Json;
