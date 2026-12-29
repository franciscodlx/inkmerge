-- Teams share live records. A printed page is a frozen copy that nobody can change afterwards.

create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  -- Whoever holds the code can join, so it is as long as a random uuid.
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at  timestamptz not null default now()
);

create table public.team_members (
  team_id   uuid not null references public.teams (id) on delete cascade,
  user_id   text not null references auth."user" (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members (user_id);

create table public.rounds (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  columns    jsonb not null check (jsonb_typeof(columns) = 'array' and pg_column_size(columns) < 8192),
  created_at timestamptz not null default now(),
  -- Lets children prove that their round belongs to their team.
  unique (id, team_id)
);
create index rounds_team_idx on public.rounds (team_id);

create table public.records (
  round_id uuid not null,
  id       text not null check (char_length(id) between 1 and 64),
  team_id  uuid not null,
  position integer not null,
  cells    jsonb not null check (jsonb_typeof(cells) = 'object' and pg_column_size(cells) < 8192),
  primary key (round_id, id),
  foreign key (round_id, team_id) references public.rounds (id, team_id) on delete cascade
);
create index records_round_idx on public.records (round_id, team_id);
create index records_team_idx on public.records (team_id);

create table public.sheets (
  -- The code printed in the corners of the page.
  id         text primary key check (id ~ '^[A-Z0-9]{10}$'),
  round_id   uuid not null,
  team_id    uuid not null,
  printed_at timestamptz not null,
  printed    jsonb not null check (jsonb_typeof(printed) = 'object' and pg_column_size(printed) < 65536),
  foreign key (round_id, team_id) references public.rounds (id, team_id) on delete cascade
);
create index sheets_round_idx on public.sheets (round_id, team_id);
create index sheets_team_idx on public.sheets (team_id);

-- Access: members of a team see and change what belongs to it, and nothing else.

create schema private;
grant usage on schema private to authenticated;

create function private.my_team_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select team_id from public.team_members where user_id = (select auth.uid()) $$;
revoke execute on function private.my_team_ids() from public;
grant execute on function private.my_team_ids() to authenticated;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.rounds enable row level security;
alter table public.records enable row level security;
alter table public.sheets enable row level security;

create policy "members_read" on public.teams for select to authenticated
  using (id in (select private.my_team_ids()));
create policy "members_read" on public.team_members for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "members_read" on public.rounds for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "members_read" on public.records for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "members_update" on public.records for update to authenticated
  using (team_id in (select private.my_team_ids()))
  with check (team_id in (select private.my_team_ids()));
create policy "members_read" on public.sheets for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "members_print" on public.sheets for insert to authenticated
  with check (team_id in (select private.my_team_ids()));

grant select on public.teams, public.team_members, public.rounds, public.records, public.sheets to authenticated;
grant update (cells) on public.records to authenticated;
-- No update or delete: the printed copy is the base of the merge, so it must stay as printed.
grant insert on public.sheets to authenticated;

-- Teams start through functions, because nobody may add themselves to a team they were not invited to.

create function public.create_team(team_name text, round_title text, round_columns jsonb, round_rows jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me text := auth.uid();
  new_team uuid;
  new_round uuid;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- One at a time per person, so the limit below holds.
  perform pg_advisory_xact_lock(hashtextextended(me, 0));
  if (select count(*) from public.team_members where user_id = me) >= 5 then
    raise exception 'A person can be in 5 teams' using errcode = 'P0001', hint = 'team-limit';
  end if;
  if jsonb_typeof(round_rows) is distinct from 'array' or jsonb_array_length(round_rows) > 100 then
    raise exception 'A round holds up to 100 records' using errcode = 'P0001', hint = 'too-many-records';
  end if;

  insert into public.teams (name) values (btrim(team_name)) returning id into new_team;
  insert into public.team_members (team_id, user_id) values (new_team, me);
  insert into public.rounds (team_id, title, columns)
    values (new_team, round_title, round_columns) returning id into new_round;
  insert into public.records (round_id, team_id, id, position, cells)
    select new_round, new_team, item ->> 'id', at, item -> 'cells'
    from jsonb_array_elements(round_rows) with ordinality as listed (item, at);
  return new_team;
end
$$;

create function public.join_team(code text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me text := auth.uid();
  found_team uuid;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me, 0));
  select id into found_team from public.teams where invite_code = code;
  if found_team is null
    or exists (select 1 from public.team_members where team_id = found_team and user_id = me) then
    return found_team;
  end if;
  if (select count(*) from public.team_members where user_id = me) >= 5 then
    raise exception 'A person can be in 5 teams' using errcode = 'P0001', hint = 'team-limit';
  end if;
  insert into public.team_members (team_id, user_id) values (found_team, me);
  return found_team;
end
$$;

-- Every change to a record goes through here, from the office or from a page. Each write names the
-- value it expects to replace. If any of them moved, nothing is written and the moved cells come back.
create function public.write_cells(target_round uuid, writes jsonb)
returns table (row_id text, column_key text, current_value jsonb)
language plpgsql security invoker set search_path = ''
as $$
begin
  if jsonb_typeof(writes) is distinct from 'array' or jsonb_array_length(writes) > 500 then
    raise exception 'Send up to 500 changes at once' using errcode = 'P0001', hint = 'too-many-changes';
  end if;

  -- Same order for everybody, so two merges wait for each other instead of deadlocking.
  perform 1 from public.records r
    where r.round_id = target_round and r.id in (select w ->> 'rowId' from jsonb_array_elements(writes) w)
    order by r.id
    for update;

  return query
    select w ->> 'rowId', w ->> 'columnKey', r.cells -> (w ->> 'columnKey')
    from jsonb_array_elements(writes) w
    left join public.records r on r.round_id = target_round and r.id = w ->> 'rowId'
    where r.id is null
      -- A cell that was never filled in reads as an empty box or an empty line.
      or coalesce(
           r.cells -> (w ->> 'columnKey'),
           case jsonb_typeof(w -> 'expected') when 'boolean' then 'false'::jsonb else '""'::jsonb end
         ) is distinct from w -> 'expected';
  if found then
    return;
  end if;

  update public.records r
    set cells = r.cells || changed.cells
    from (
      select w ->> 'rowId' as id, jsonb_object_agg(w ->> 'columnKey', w -> 'value') as cells
      from jsonb_array_elements(writes) w
      group by 1
    ) changed
    where r.round_id = target_round and r.id = changed.id;
end
$$;

revoke execute on function
  public.create_team(text, text, jsonb, jsonb), public.join_team(text), public.write_cells(uuid, jsonb)
  from public, anon;
grant execute on function
  public.create_team(text, text, jsonb, jsonb), public.join_team(text), public.write_cells(uuid, jsonb)
  to authenticated;
