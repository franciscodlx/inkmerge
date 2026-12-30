-- Who merged which page, what it changed, and a small picture of the ink behind each change.
create table public.merges (
  id             uuid primary key default gen_random_uuid(),
  round_id       uuid not null,
  team_id        uuid not null,
  sheet_id       text not null references public.sheets (id) on delete cascade,
  merged_at      timestamptz not null default now(),
  -- The name on the account that day. Not its id or its email: teammates see this.
  merged_by      text check (char_length(merged_by) <= 120),
  changes        jsonb not null check (jsonb_typeof(changes) = 'array' and pg_column_size(changes) < 400000),
  undone_at      timestamptz,
  undone_by      text check (char_length(undone_by) <= 120),
  kept           jsonb,
  foreign key (round_id, team_id) references public.rounds (id, team_id) on delete cascade
);
create index merges_round_idx on public.merges (round_id, merged_at desc);
create index merges_team_idx on public.merges (team_id);
create index merges_sheet_idx on public.merges (sheet_id);

alter table public.merges enable row level security;
create policy "members_read" on public.merges for select to authenticated
  using (team_id in (select private.my_team_ids()));
-- Read only: history is written by the two functions below, together with the records.
grant select on public.merges to authenticated;

create function private.my_name() returns text
language sql stable set search_path = ''
as $$ select nullif(left(btrim(auth.jwt() ->> 'name'), 120), '') $$;
revoke execute on function private.my_name() from public;

-- Writes the ink and its history, or neither. Same answer as write_cells: the cells that moved.
create function public.merge_page(target_round uuid, page text, changes jsonb)
returns table (row_id text, column_key text, current_value jsonb)
language plpgsql security definer set search_path = ''
as $$
declare
  owner_team uuid;
begin
  -- This function skips row-level security, so it asks for itself.
  select s.team_id into owner_team
    from public.sheets s
    join public.team_members m on m.team_id = s.team_id and m.user_id = (select auth.uid())
    where s.id = page and s.round_id = target_round;
  if owner_team is null then
    raise exception 'No such page in this list' using errcode = '42501';
  end if;
  if exists (
    select 1 from jsonb_array_elements(changes) c
    where jsonb_typeof(c -> 'ink') = 'string'
      and (length(c ->> 'ink') > 12000 or c ->> 'ink' !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$')
  ) then
    raise exception 'A picture of ink is a small PNG' using errcode = 'P0001', hint = 'bad-ink';
  end if;
  -- One merge or undo at a time in each list.
  perform pg_advisory_xact_lock(hashtextextended(target_round::text, 0));

  return query select w.row_id, w.column_key, w.current_value from public.write_cells(target_round, changes) w;
  if found or jsonb_array_length(changes) = 0 then
    return;
  end if;

  insert into public.merges (round_id, team_id, sheet_id, merged_by, changes)
    values (target_round, owner_team, page, private.my_name(), changes);
  delete from public.merges old
    where old.round_id = target_round and old.id not in (
      select recent.id from public.merges recent
      where recent.round_id = target_round order by recent.merged_at desc limit 50
    );
end
$$;

-- Puts back what a merge changed, except the cells somebody changed again since. Returns those.
create function public.undo_merge(target_merge uuid)
returns table (row_id text, column_key text)
language plpgsql security definer set search_path = ''
as $$
declare
  target public.merges;
  staying jsonb;
begin
  select * into target from public.merges m
    where m.id = target_merge
      and m.team_id in (select t.team_id from public.team_members t where t.user_id = (select auth.uid()));
  if target.id is null then
    raise exception 'No such merge' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target.round_id::text, 0));
  -- Somebody may have undone it while we waited.
  if not exists (select 1 from public.merges m where m.id = target_merge and m.undone_at is null) then
    raise exception 'Already undone' using errcode = 'P0001', hint = 'already-undone';
  end if;

  perform 1 from public.records r
    where r.round_id = target.round_id
      and r.id in (select c ->> 'rowId' from jsonb_array_elements(target.changes) c)
    order by r.id
    for update;

  select coalesce(jsonb_agg(jsonb_build_object('rowId', c ->> 'rowId', 'columnKey', c ->> 'columnKey')), '[]'::jsonb)
    into staying
    from jsonb_array_elements(target.changes) c
    left join public.records r on r.round_id = target.round_id and r.id = c ->> 'rowId'
    where r.id is null or r.cells -> (c ->> 'columnKey') is distinct from c -> 'value';

  update public.records r
    set cells = r.cells || back.cells
    from (
      select c ->> 'rowId' as id, jsonb_object_agg(c ->> 'columnKey', c -> 'expected') as cells
      from jsonb_array_elements(target.changes) c
      where not staying @> jsonb_build_array(
        jsonb_build_object('rowId', c ->> 'rowId', 'columnKey', c ->> 'columnKey'))
      group by 1
    ) back
    where r.round_id = target.round_id and r.id = back.id;

  update public.merges m
    set undone_at = now(), undone_by = private.my_name(), kept = staying
    where m.id = target_merge;
  return query select k ->> 'rowId', k ->> 'columnKey' from jsonb_array_elements(staying) k;
end
$$;

revoke execute on function public.merge_page(uuid, text, jsonb), public.undo_merge(uuid) from public, anon;
grant execute on function public.merge_page(uuid, text, jsonb), public.undo_merge(uuid) to authenticated;
