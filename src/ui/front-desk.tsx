'use client';
import { type SyntheticEvent, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { mealRoute } from '@/domain/meal-route';
import type { Sheet, Table } from '@/domain/sheet';
import { type Backend, backend } from '@/infrastructure/backend';
import {
  browserHasWork,
  browserSpace,
  openBrowserPage,
  resetBrowserSpace,
  startBrowserList,
} from '@/infrastructure/browser-space';
import { pageFromHash } from '@/infrastructure/page-link';
import {
  addList,
  BackendError,
  createTeam,
  joinTeam,
  listTeams,
  type Team,
  teamSpace,
} from '@/infrastructure/team-space';
import { type Say, SILENCE, useLanguage, useSaying, useWords } from './language';
import { Workspace } from './workspace';

type Account =
  | { readonly status: 'checking' }
  | { readonly status: 'unavailable' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly teams: readonly Team[]; readonly teamId: string | undefined };

const INVITATION = 'inkmerge.invitation';

/** Decides where the visitor works: the demo in their browser, or their team's shared records. */
export const FrontDesk = () => {
  const [account, setAccount] = useState<Account>({ status: 'checking' });
  const [invitation, setInvitation] = useState<string | null>(null);
  const { account: words, lists, phone } = useWords();
  const language = useLanguage();
  const [notice, setNotice] = useSaying();
  const [demo, setDemo] = useState<{ run: number; list: Table; page?: Sheet; arrival?: Say }>({
    run: 0,
    list: mealRoute,
  });

  /** A page that came in a link and waits for a yes. */
  const [handed, setHanded] = useState<Sheet | null>(null);

  const openPage = useCallback(
    (page: Sheet) => {
      try {
        openBrowserPage(page);
      } catch {
        setNotice(({ lists: say }) => say.noRoom);
        return;
      }
      setHanded(null);
      setNotice(() => '');
      setDemo(({ run }) => ({
        run: run + 1,
        list: page.table,
        page,
        arrival: ({ phone }) => phone.arrived(page.id),
      }));
    },
    [setNotice],
  );

  const openTeam = useCallback(async (client: Backend, teamId?: string) => {
    const teams = await listTeams(client);
    setAccount({ status: 'signed-in', teams, teamId: teamId ?? teams[0]?.id });
  }, []);

  useEffect(() => {
    const handOver = async (): Promise<void> => {
      const { hash } = window.location;
      if (!hash.startsWith('#page=')) return;
      window.history.replaceState(null, '', window.location.pathname);
      const page = await pageFromHash(hash);
      if (!page) setNotice(({ phone }) => phone.broken);
      // A link never erases a list by itself.
      else if (browserHasWork()) setHanded(page);
      else openPage(page);
    };
    const check = async (): Promise<void> => {
      setInvitation(takeInvitation());
      const client = backend();
      if (!client) {
        setAccount({ status: 'unavailable' });
        return;
      }
      try {
        const { data, error } = await client.auth.getSession();
        if (error) {
          setAccount({ status: 'unavailable' });
          return;
        }
        if (!data.session) {
          setAccount({ status: 'signed-out' });
          return;
        }
        await openTeam(client);
      } catch {
        setAccount({ status: 'unavailable' });
      }
    };
    // The page does not wait for the account: without a connection to it, the demo still works.
    const onLink = (): void => void handOver();
    onLink();
    void check();
    // A link pasted over the open app changes the address without loading the page again.
    window.addEventListener('hashchange', onLink);
    return () => window.removeEventListener('hashchange', onLink);
  }, [openPage, openTeam, setNotice]);

  const attempt = async (work: (client: Backend) => Promise<void>): Promise<void> => {
    const client = backend();
    if (!client) return;
    setNotice(SILENCE);
    try {
      await work(client);
    } catch (error) {
      const full = error instanceof BackendError && error.hint === 'team-limit';
      setNotice(({ account: say }) => (full ? say.teamLimit : say.teamUnreachable));
    }
  };

  const dropInvitation = (): void => {
    sessionStorage.removeItem(INVITATION);
    setInvitation(null);
  };

  const signIn = (page: 'sign-in' | 'sign-up') =>
    attempt((client) => {
      window.location.assign(
        client.auth.hostedSignInUrl({ redirectUri: `${window.location.origin}/`, page, lang: language }),
      );
      return Promise.resolve();
    });

  const accept = (code: string) =>
    attempt(async (client) => {
      const teamId = await joinTeam(client, code);
      dropInvitation();
      if (teamId === null) {
        setNotice(({ account: say }) => say.badInvitation);
        return;
      }
      await openTeam(client, teamId);
    });

  const signOut = () =>
    attempt(async (client) => {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      setAccount({ status: 'signed-out' });
    });

  const team =
    account.status === 'signed-in'
      ? account.teams.find((candidate) => candidate.id === account.teamId)
      : undefined;
  const client = team ? backend() : null;

  return (
    <>
      <section className={team ? 'account account-team' : 'account'} aria-label={words.label}>
        {handed && (
          <div className="actions">
            <p>{account.status === 'signed-in' ? phone.signedIn : phone.asks(handed.table.title)}</p>
            {account.status !== 'signed-in' && (
              <button type="button" className="primary" onClick={() => openPage(handed)}>
                {phone.openPage}
              </button>
            )}
            <button type="button" onClick={() => setHanded(null)}>
              {words.notNow}
            </button>
          </div>
        )}
        {account.status === 'checking' && <p>{words.checking}</p>}
        {account.status === 'unavailable' && <p>{words.unavailable}</p>}
        {account.status === 'signed-out' && (
          <>
            <p>{invitation ? words.invitedOut : words.demo}</p>
            <div className="actions">
              <button type="button" onClick={() => void signIn('sign-in')}>
                {words.signIn}
              </button>
              <button type="button" onClick={() => void signIn('sign-up')}>
                {words.signUp}
              </button>
            </div>
          </>
        )}
        {account.status === 'signed-in' && (
          <>
            {invitation && (
              <div className="actions">
                <p>{words.invited}</p>
                <button type="button" className="primary" onClick={() => void accept(invitation)}>
                  {words.join}
                </button>
                <button type="button" onClick={dropInvitation}>
                  {words.notNow}
                </button>
              </div>
            )}
            {team ? (
              <TeamBar
                team={team}
                teams={account.teams}
                onPick={(teamId) => setAccount({ ...account, teamId })}
                onSignOut={() => void signOut()}
              />
            ) : (
              <>
                <NewTeam
                  onCreate={(name) =>
                    attempt(async (now) => openTeam(now, await createTeam(now, name, mealRoute)))
                  }
                />
                <button type="button" onClick={() => void signOut()}>
                  {words.signOut}
                </button>
              </>
            )}
          </>
        )}
        <p role="alert" className="notice">
          {notice}
        </p>
      </section>
      {team && client ? (
        <TeamWorkspace
          key={team.id}
          client={client}
          team={team}
          onListsChanged={() => openTeam(client, team.id)}
        />
      ) : (
        <Workspace
          key={`demo-${demo.run}`}
          space={browserSpace}
          initial={demo.list}
          page={demo.page}
          arrival={demo.arrival}
          solo
          newListEffect={lists.demoEffect}
          onNewList={(list) => {
            try {
              startBrowserList(list);
            } catch {
              return Promise.resolve<Say>((now) => now.lists.noRoom);
            }
            setDemo({ run: demo.run + 1, list, arrival: (now) => now.lists.ready(list.title) });
            return Promise.resolve(null);
          }}
          onStartOver={() => {
            resetBrowserSpace();
            setDemo({ run: demo.run + 1, list: mealRoute, arrival: (now) => now.lists.exampleBack });
          }}
        />
      )}
    </>
  );
};

interface TeamWorkspaceProps {
  readonly client: Backend;
  readonly team: Team;
  readonly onListsChanged: () => Promise<void>;
}

const TeamWorkspace = ({ client, team, onListsChanged }: TeamWorkspaceProps) => {
  const { lists } = useWords();
  const [open, setOpen] = useState<{ id: string | undefined; arrival?: Say }>({ id: team.lists[0]?.id });
  const listId = open.id;
  const space = useMemo(() => listId && teamSpace(client, team.id, listId), [client, team.id, listId]);
  if (!space) return null;

  const add = async (list: Table): Promise<Say | null> => {
    try {
      const id = await addList(client, team.id, list);
      await onListsChanged();
      setOpen({ id, arrival: (now) => now.lists.readyForTeam(list.title) });
      return null;
    } catch (error) {
      const full = error instanceof BackendError && error.hint === 'list-limit';
      return (now) => (full ? now.lists.limit : now.lists.notSaved);
    }
  };

  return (
    <Workspace
      key={space.id}
      space={space}
      arrival={open.arrival}
      newListEffect={lists.teamEffect}
      onNewList={add}
      lists={
        team.lists.length > 1 && (
          <label className="pick">
            {lists.pick}
            <select value={space.id} onChange={(event) => setOpen({ id: event.target.value })}>
              {team.lists.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        )
      }
    />
  );
};

const NewTeam = ({ onCreate }: { readonly onCreate: (name: string) => Promise<void> }) => {
  const { account: words } = useWords();
  const [busy, setBusy] = useState(false);
  const submit = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('team');
    if (typeof name !== 'string' || !name.trim()) return;
    setBusy(true);
    await onCreate(name);
    setBusy(false);
  };
  return (
    <form onSubmit={(event) => void submit(event)}>
      <label>
        {words.nameTeam}
        <input type="text" name="team" required maxLength={80} autoComplete="organization" />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        {words.createTeam}
      </button>
      <p>{words.createTeamHelp}</p>
    </form>
  );
};

interface TeamBarProps {
  readonly team: Team;
  readonly teams: readonly Team[];
  readonly onPick: (teamId: string) => void;
  readonly onSignOut: () => void;
}

const TeamBar = ({ team, teams, onPick, onSignOut }: TeamBarProps) => {
  const { account: words } = useWords();
  const id = useId();
  const [inviting, setInviting] = useState(false);
  const link = `${window.location.origin}/#join=${team.inviteCode}`;
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div className="account-row">
        {teams.length > 1 ? (
          <label className="pick">
            {words.team}
            <select value={team.id} onChange={(event) => onPick(event.target.value)}>
              {teams.map(({ id: value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            {words.team}: <strong>{team.name}</strong>
          </p>
        )}
        <button
          type="button"
          aria-expanded={inviting}
          aria-controls={`${id}-invite`}
          onClick={() => {
            setInviting(!inviting);
            setCopied(false);
          }}
        >
          {words.invite}
        </button>
        <button type="button" onClick={onSignOut}>
          {words.signOut}
        </button>
      </div>
      <p>{words.shared}</p>
      <div id={`${id}-invite`} hidden={!inviting} className="invite">
        <label htmlFor={id}>{words.inviteLink(team.name)}</label>
        <div className="actions">
          <input id={id} type="text" readOnly value={link} onFocus={(event) => event.target.select()} />
          <button
            type="button"
            onClick={() => {
              // If the browser refuses, the link is still there to copy by hand.
              navigator.clipboard.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {words.copy}
          </button>
        </div>
        <p role="status">{copied ? words.copied : ''}</p>
      </div>
    </>
  );
};

/** The code travels after the #, so it never reaches a server log, and it survives the trip to sign-in. */
const takeInvitation = (): string | null => {
  const code = /^#join=([0-9a-f]{32})$/u.exec(window.location.hash)?.[1];
  if (code) {
    sessionStorage.setItem(INVITATION, code);
    window.history.replaceState(null, '', window.location.pathname);
  }
  return sessionStorage.getItem(INVITATION);
};
