import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mealRoute } from '@/domain/meal-route';
import { printSheet } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';
import type { Backend } from '@/infrastructure/backend';
import { createTeam, joinTeam, listTeams, type Team, teamSpace } from '@/infrastructure/team-space';
import { spaceContract } from '../contract/record-book';
import { cleanUp, signedIn, teamName, visitor } from './stack';

afterAll(cleanUp);

const startTeam = async (client: Backend, name: string): Promise<Team> => {
  const id = await createTeam(client, teamName(name), mealRoute);
  return (await listTeams(client)).find((team) => team.id === id)!;
};
const newSheet = () =>
  printSheet(mealRoute, sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))), new Date());
const ring = (value: string) => [{ rowId: 'r1', columnKey: 'note', expected: 'Ring twice', value }];

describe('a team’s shared records', () => {
  spaceContract(async () => {
    const client = await signedIn('contract');
    return teamSpace(client, await startTeam(client, 'Contract'));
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
    await teamSpace(ana, team).sheets.save(sheet);
    const outside = teamSpace(ben, team);
    expect(await listTeams(ben)).toEqual([]);
    expect(await outside.sheets.find(sheet.id)).toBeNull();
    await expect(outside.records.load()).rejects.toThrow();
    expect(await outside.records.write(ring('Hacked'))).toEqual([
      { rowId: 'r1', columnKey: 'note', current: null },
    ]);
    await expect(outside.sheets.save(newSheet())).rejects.toThrow();
    for (const table of ['teams', 'team_members', 'rounds', 'records', 'sheets'] as const) {
      expect((await ben.from(table).select('*')).data).toEqual([]);
    }
  });

  it('refuses everything to somebody who is not signed in', async () => {
    const nobody = visitor();
    for (const table of ['teams', 'team_members', 'rounds', 'records', 'sheets'] as const) {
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
    await teamSpace(ana, team).sheets.save(sheet);
    expect((await ana.from('sheets').update({ printed: {} }).eq('id', sheet.id)).error?.code).toBe('42501');
    expect((await ana.from('sheets').delete().eq('id', sheet.id)).error?.code).toBe('42501');
  });

  it('keeps a page inside the team that owns the round', async () => {
    const own = await startTeam(ben, 'South kitchen');
    const mixed = teamSpace(ben, { ...own, roundId: team.roundId });
    await expect(mixed.sheets.save(newSheet())).rejects.toMatchObject({ code: 'WRITE_CONFLICT' });
  });

  it('opens with an invitation, and only with a real one', async () => {
    const cleo = await signedIn('cleo');
    expect(await joinTeam(cleo, 'f'.repeat(32))).toBeNull();
    expect(await joinTeam(cleo, team.inviteCode)).toBe(team.id);
    expect(await joinTeam(cleo, team.inviteCode)).toBe(team.id);
    expect(await teamSpace(cleo, team).records.load()).toMatchObject({ title: mealRoute.title });
  });

  it('lets exactly one of two people change the same cell at the same moment', async () => {
    const shared = await startTeam(ana, 'Race');
    await joinTeam(ben, shared.inviteCode);
    const tries = Array.from({ length: 10 }, (_, i) =>
      teamSpace(i % 2 ? ana : ben, shared).records.write(ring(`Try ${i}`)),
    );
    const results = await Promise.all(tries);
    expect(results.filter((moved) => moved.length === 0)).toHaveLength(1);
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
