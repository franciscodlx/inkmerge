'use client';
import { type SyntheticEvent, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { mealRoute } from '@/domain/meal-route';
import type { Table } from '@/domain/sheet';
import { type Backend, backend } from '@/infrastructure/backend';
import { browserSpace, resetBrowserSpace, startBrowserList } from '@/infrastructure/browser-space';
import {
  addList,
  BackendError,
  createTeam,
  joinTeam,
  listTeams,
  type Team,
  teamSpace,
} from '@/infrastructure/team-space';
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
  const [notice, setNotice] = useState('');
  const [demo, setDemo] = useState<{ run: number; list: Table; arrival?: string }>({
    run: 0,
    list: mealRoute,
  });

  const openTeam = useCallback(async (client: Backend, teamId?: string) => {
    const teams = await listTeams(client);
    setAccount({ status: 'signed-in', teams, teamId: teamId ?? teams[0]?.id });
  }, []);

  useEffect(() => {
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
    void check();
  }, [openTeam]);

  const attempt = async (work: (client: Backend) => Promise<void>): Promise<void> => {
    const client = backend();
    if (!client) return;
    setNotice('');
    try {
      await work(client);
    } catch (error) {
      setNotice(
        error instanceof BackendError && error.hint === 'team-limit'
          ? 'You are already in 5 teams, which is the limit.'
          : 'The team records could not be reached. Check your connection and try again.',
      );
    }
  };

  const dropInvitation = (): void => {
    sessionStorage.removeItem(INVITATION);
    setInvitation(null);
  };

  const signIn = (page: 'sign-in' | 'sign-up') =>
    attempt((client) => {
      window.location.assign(
        client.auth.hostedSignInUrl({ redirectUri: `${window.location.origin}/`, page }),
      );
      return Promise.resolve();
    });

  const accept = (code: string) =>
    attempt(async (client) => {
      const teamId = await joinTeam(client, code);
      dropInvitation();
      if (teamId === null) {
        setNotice('This invitation does not match any team. Ask for a new link.');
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
      <section className={team ? 'account account-team' : 'account'} aria-label="Account">
        {account.status === 'checking' && <p>Checking whether you are signed in. The demo below is ready.</p>}
        {account.status === 'unavailable' && (
          <p>This is the demo, and it stays in your browser. Team sign-in is not available right now.</p>
        )}
        {account.status === 'signed-out' && (
          <>
            <p>
              {invitation
                ? 'You have been invited to a team. Sign in or create an account to join it.'
                : 'This is the demo, and it stays in your browser. Sign in to share live records with your team.'}
            </p>
            <div className="actions">
              <button type="button" onClick={() => void signIn('sign-in')}>
                Sign in
              </button>
              <button type="button" onClick={() => void signIn('sign-up')}>
                Create an account
              </button>
            </div>
          </>
        )}
        {account.status === 'signed-in' && (
          <>
            {invitation && (
              <div className="actions">
                <p>You have been invited to a team.</p>
                <button type="button" className="primary" onClick={() => void accept(invitation)}>
                  Join the team
                </button>
                <button type="button" onClick={dropInvitation}>
                  Not now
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
                  Sign out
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
          arrival={demo.arrival}
          newListEffect="It replaces the list in this browser, so download that one first if you need it."
          onNewList={(list) => {
            try {
              startBrowserList(list);
            } catch {
              return Promise.resolve('This browser has no room left for the list.');
            }
            setDemo({ run: demo.run + 1, list, arrival: `${list.title} is ready.` });
            return Promise.resolve(null);
          }}
          onStartOver={() => {
            resetBrowserSpace();
            setDemo({ run: demo.run + 1, list: mealRoute, arrival: 'The example is back.' });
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
  const [open, setOpen] = useState<{ id: string | undefined; arrival?: string }>({ id: team.lists[0]?.id });
  const listId = open.id;
  const space = useMemo(() => listId && teamSpace(client, team.id, listId), [client, team.id, listId]);
  if (!space) return null;

  const add = async (list: Table): Promise<string | null> => {
    try {
      const id = await addList(client, team.id, list);
      await onListsChanged();
      setOpen({ id, arrival: `${list.title} is ready, and the team can see it.` });
      return null;
    } catch (error) {
      return error instanceof BackendError && error.hint === 'list-limit'
        ? 'Your team already has 20 lists, which is the limit.'
        : 'Your list was not saved. Check your connection and try again.';
    }
  };

  return (
    <Workspace
      key={space.id}
      space={space}
      arrival={open.arrival}
      newListEffect="It is added next to your team’s other lists."
      onNewList={add}
      lists={
        team.lists.length > 1 && (
          <label className="pick">
            List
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
        Name your team
        <input type="text" name="team" required maxLength={80} autoComplete="organization" />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        Create the team
      </button>
      <p>It starts with the example round, and you can invite people by link.</p>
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
  const id = useId();
  const [inviting, setInviting] = useState(false);
  const link = `${window.location.origin}/#join=${team.inviteCode}`;
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div className="account-row">
        {teams.length > 1 ? (
          <label className="pick">
            Team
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
            Team: <strong>{team.name}</strong>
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
          Invite someone
        </button>
        <button type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>
      <p>Everyone in the team sees these records.</p>
      <div id={`${id}-invite`} hidden={!inviting} className="invite">
        <label htmlFor={id}>Anyone with this link can join {team.name}</label>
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
            Copy the link
          </button>
        </div>
        <p role="status">{copied ? 'Copied' : ''}</p>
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
