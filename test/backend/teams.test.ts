import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mealRoute } from '@/domain/meal-route';
import { printSheet } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import type { Backend } from '@/infrastructure/backend';
import { addList, createTeam, joinTeam, listTeams, type Team, teamSpace } from '@/infrastructure/team-space';
import { spaceContract } from '../contract/record-book';
import { cleanUp, signedIn, teamName, visitor } from './stack';

afterAll(cleanUp);

const startTeam = async (client: Backend, name: string): Promise<Team> => {
  const id = await createTeam(client, teamName(name), mealRoute);
  return (await listTeams(client)).find((team) => team.id === id)!;
};
const open = (client: Backend, team: Team) => teamSpace(client, team.id, team.lists[0]!.id);
const newSheet = () =>
  printSheet(mealRoute, sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))), new Date());
const ring = (value: string) => [{ rowId: 'r1', columnKey: 'note', expected: 'Ring twice', value }];

describe('a team’s shared records', () => {
  spaceContract(async () => {
    const client = await signedIn('contract');
    return open(client, await startTeam(client, 'Contract'));
  });
});

describe('who can see and change what', () => {
  let ana: Backend;
  let ben: Backend;
  let team: Team;

  beforeAll(async () => {
    [ana, ben] = await Promise.all([signedIn('ana'), signedIn('ben')]);
    team = await startTeam(ana, 'North kitchen');
  });

  it('hides a team from people outside it', async () => {
    const sheet = newSheet();
    await open(ana, team).sheets.save([sheet]);
    const outside = open(ben, team);
    expect(await listTeams(ben)).toEqual([]);
    expect(await outside.sheets.find(sheet.id)).toBeNull();
    await expect(outside.records.load()).rejects.toThrow();
    expect(await outside.records.write(ring('Hacked'))).toEqual([
      { rowId: 'r1', columnKey: 'note', current: null },
    ]);
    await expect(outside.sheets.save([newSheet()])).rejects.toThrow();
    for (const table of ['teams', 'team_members', 'rounds', 'records', 'sheets', 'merges'] as const) {
      expect((await ben.from(table).select('*')).data).toEqual([]);
    }
  });

  it('refuses everything to somebody who is not signed in', async () => {
    const nobody = visitor();
    for (const table of ['teams', 'team_members', 'rounds', 'records', 'sheets', 'merges'] as const) {
      expect((await nobody.from(table).select('*')).error?.code).toBe('42501');
    }
    await expect(createTeam(nobody, teamName('Nobody'), mealRoute)).rejects.toMatchObject({ code: '42501' });
    await expect(joinTeam(nobody, team.inviteCode)).rejects.toMatchObject({ code: '42501' });
  });

  it('lets nobody add themselves to a team, or change a printed page', async () => {
    const { data } = await ben.auth.getSession();
    const self = await ben.from('team_members').insert({ team_id: team.id, user_id: data.session!.user.id });
    expect(self.error?.code).toBe('42501');
    const sheet = newSheet();
    await open(ana, team).sheets.save([sheet]);
    expect((await ana.from('sheets').update({ printed: {} }).eq('id', sheet.id)).error?.code).toBe('42501');
    expect((await ana.from('sheets').delete().eq('id', sheet.id)).error?.code).toBe('42501');
  });

  it('keeps a page inside the team that owns the round', async () => {
    const own = await startTeam(ben, 'South kitchen');
    const mixed = teamSpace(ben, own.id, team.lists[0]!.id);
    await expect(mixed.sheets.save([newSheet()])).rejects.toMatchObject({ code: 'WRITE_CONFLICT' });
  });

  it('opens with an invitation, and only with a real one', async () => {
    const cleo = await signedIn('cleo');
    expect(await joinTeam(cleo, 'f'.repeat(32))).toBeNull();
    expect(await joinTeam(cleo, team.inviteCode)).toBe(team.id);
    expect(await joinTeam(cleo, team.inviteCode)).toBe(team.id);
    expect(await open(cleo, team).records.load()).toMatchObject({ title: mealRoute.title });
  });

  it('lets exactly one of two people change the same cell at the same moment', async () => {
    const shared = await startTeam(ana, 'Race');
    await joinTeam(ben, shared.inviteCode);
    const tries = Array.from({ length: 10 }, (_, i) =>
      open(i % 2 ? ana : ben, shared).records.write(ring(`Try ${i}`)),
    );
    const results = await Promise.all(tries);
    expect(results.filter((moved) => moved.length === 0)).toHaveLength(1);
  });

  it('keeps a page inside the list it was printed from', async () => {
    const shared = await startTeam(ana, 'Two lists');
    const listId = await addList(ana, shared.id, { ...mealRoute, title: 'Another round' });
    const sheet = newSheet();
    await open(ana, shared).sheets.save([sheet]);
    // Both lists have a row r1: read against the other list, this page would change the wrong person.
    expect(await teamSpace(ana, shared.id, listId).sheets.find(sheet.id)).toBeNull();
    expect(await open(ana, shared).sheets.find(sheet.id)).toEqual(sheet);
    const lists = (await listTeams(ana)).find(({ id }) => id === shared.id)!.lists;
    expect(lists.map(({ title }) => title)).toEqual(['Another round', mealRoute.title]);
  });

  it('lets only members add a list, and only one that fits', async () => {
    await expect(addList(ben, team.id, mealRoute)).rejects.toMatchObject({ code: '42501' });
    await expect(addList(visitor(), team.id, mealRoute)).rejects.toMatchObject({ code: '42501' });
    const rows = Array.from({ length: 101 }, (_, i) => ({ id: `r${i}`, cells: {} }));
    await expect(addList(ana, team.id, { ...mealRoute, rows })).rejects.toMatchObject({
      hint: 'too-many-records',
    });
  });

  it('shows who merged, and lets nobody outside read or undo it', async () => {
    const shared = await startTeam(ana, 'History');
    const space = open(ana, shared);
    const sheet = newSheet();
    await space.sheets.save([sheet]);
    const change = { ...ring('Ring once')[0]!, ink: null };
    await space.history.merge(sheet.id, [change]);
    const [entry] = await space.history.recent(1);
    expect(entry?.by).toBe('ana');

    const outside = open(ben, shared);
    expect(await outside.history.recent(10)).toEqual([]);
    await expect(outside.history.undo(entry!.id)).rejects.toMatchObject({ code: '42501' });
    await expect(outside.history.merge(sheet.id, [change])).rejects.toMatchObject({ code: '42501' });
    // Nobody rewrites history by hand, not even a member.
    expect((await ana.from('merges').update({ merged_by: 'ben' }).eq('id', entry!.id)).error?.code).toBe(
      '42501',
    );
    expect((await ana.from('merges').delete().eq('id', entry!.id)).error?.code).toBe('42501');

    await joinTeam(ben, shared.inviteCode);
    const both = await Promise.all([space.history.undo(entry!.id), outside.history.undo(entry!.id)]);
    expect(both).toContainEqual([]);
    expect(both).toContain(null);
  });

  it('never shows the start of an email address as a name', async () => {
    const gil = await signedIn('gil', (email) => email.split('@')[0]!);
    const space = open(gil, await startTeam(gil, 'Unnamed'));
    const sheet = newSheet();
    await space.sheets.save([sheet]);
    await space.history.merge(sheet.id, [{ ...ring('Ring once')[0]!, ink: null }]);
    expect((await space.history.recent(1))[0]?.by).toBeNull();
  });

  it('refuses a page of another list, and ink that is not a small picture', async () => {
    const shared = await startTeam(ana, 'Ink');
    const listId = await addList(ana, shared.id, mealRoute);
    const sheet = newSheet();
    await open(ana, shared).sheets.save([sheet]);
    const change = { ...ring('Ring once')[0]!, ink: null as string | null };
    await expect(teamSpace(ana, shared.id, listId).history.merge(sheet.id, [change])).rejects.toMatchObject({
      code: '42501',
    });
    for (const ink of ['https://example.com/spy.png', `data:image/png;base64,${'A'.repeat(12_000)}`]) {
      await expect(open(ana, shared).history.merge(sheet.id, [{ ...change, ink }])).rejects.toMatchObject({
        hint: 'bad-ink',
      });
    }
  });

  it('keeps the last 50 merges of a list', async () => {
    const eva = await signedIn('eva');
    const space = open(eva, await startTeam(eva, 'Many'));
    const sheet = newSheet();
    await space.sheets.save([sheet]);
    for (let i = 0, expected = 'Ring twice'; i < 52; i++) {
      const value = `Note ${i}`;
      await space.history.merge(sheet.id, [{ rowId: 'r1', columnKey: 'note', expected, value, ink: null }]);
      expected = value;
    }
    const all = await space.history.recent(100);
    expect(all).toHaveLength(50);
    expect(all.at(-1)?.changes[0]?.value).toBe('Note 2');
  });

  it('stops at 20 lists for each team', async () => {
    const finn = await signedIn('finn');
    const full = await startTeam(finn, 'Full');
    const small = { ...mealRoute, rows: mealRoute.rows.slice(0, 1) };
    await Promise.all(Array.from({ length: 19 }, () => addList(finn, full.id, small)));
    await expect(addList(finn, full.id, small)).rejects.toMatchObject({ hint: 'list-limit' });
  });

  it('stops at 5 teams for each person', async () => {
    const dana = await signedIn('dana');
    for (let i = 0; i < 5; i++) await createTeam(dana, teamName(`Dana ${i}`), mealRoute);
    await expect(createTeam(dana, teamName('Dana 6'), mealRoute)).rejects.toMatchObject({
      hint: 'team-limit',
    });
    await expect(joinTeam(dana, team.inviteCode)).rejects.toMatchObject({ hint: 'team-limit' });
  });
});
