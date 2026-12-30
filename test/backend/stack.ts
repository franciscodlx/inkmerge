import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Backend } from '@/infrastructure/backend';
import type { Database } from '@/infrastructure/database.types';
import { LOCAL_KEY, localEndpoint } from './local-endpoint';

/** The local stack only: these helpers create people and teams, and remove exactly those afterwards. */
export const requireEndpoint = (): string => {
  const endpoint = localEndpoint();
  if (!endpoint) throw new Error('Start the local backend first: aws amplifygen3 local run');
  return endpoint;
};

const run = randomUUID().slice(0, 8);
const emails: string[] = [];

export const teamName = (name: string): string => `test-${run} ${name}`;
export const newPerson = (tag: string) => {
  const person = {
    email: `test-${run}-${tag}-${emails.length}@example.com`,
    password: randomBytes(12).toString('hex'),
  };
  emails.push(person.email);
  return person;
};

export const visitor = (): Backend => createClient<Database>(requireEndpoint(), LOCAL_KEY);

/** In Node every client keeps its own session, so each one is a different person. */
export const signedIn = async (
  tag: string,
  nameFrom: (email: string) => string = () => tag,
): Promise<Backend> => {
  const client = visitor();
  const { email, password } = newPerson(tag);
  const up = await client.auth.signUp.email({ email, password, name: nameFrom(email) });
  if (up.error) throw new Error(up.error.message);
  const session = await client.auth.signIn.email({ email, password });
  if (session.error) throw new Error(session.error.message);
  return client;
};

const amplify = (...args: string[]) =>
  execFileSync('aws', ['amplifygen3', 'local', ...args], { stdio: 'pipe' });

export const cleanUp = (): void => {
  amplify('db', 'query', `delete from public.teams where name like 'test-${run} %'`);
  const people = emails.map((email) => `'${email}'`).join(', ');
  if (people) {
    query(
      `delete from private.reading_counts where who in (select id from auth."user" where email in (${people}))`,
    );
  }
  for (const email of emails.splice(0)) {
    try {
      amplify('backend', 'user', 'delete', '--email', email, '--yes');
    } catch {
      // The person never finished signing up, so there is nobody to remove.
    }
  }
};

const query = (sql: string): Record<string, string>[] =>
  JSON.parse(amplify('db', 'query', sql, '--output', 'json').toString()) as Record<string, string>[];

const TODAY = "(now() at time zone 'utc')::date";

/** Readings everybody has used today on this local stack. */
export const usedToday = (): number =>
  Number(
    query(
      `select coalesce(sum(used), 0) as used from private.reading_counts where day = ${TODAY} and who = '*'`,
    )[0]?.used,
  );

export const setUsedToday = (used: number): void => {
  query(
    used > 0
      ? `insert into private.reading_counts values (${TODAY}, '*', ${used})
         on conflict (day, who) do update set used = excluded.used`
      : `delete from private.reading_counts where day = ${TODAY} and who = '*'`,
  );
};
