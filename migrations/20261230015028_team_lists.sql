-- A team can work on lists of its own, next to the example it started with.
create function public.add_list(target_team uuid, list_title text, list_columns jsonb, list_rows jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_round uuid;
begin
  -- This function skips row-level security, so it asks for itself. Same answer for "not yours" and "no such team".
  if target_team is null or not exists (
    select 1 from public.team_members where team_id = target_team and user_id = (select auth.uid())
  ) then
    raise exception 'Not a member of this team' using errcode = '42501';
  end if;
  -- One at a time per team, so the limit below holds.
  perform pg_advisory_xact_lock(hashtextextended(target_team::text, 0));
  if (select count(*) from public.rounds where team_id = target_team) >= 20 then
    raise exception 'A team holds up to 20 lists' using errcode = 'P0001', hint = 'list-limit';
  end if;
  if jsonb_typeof(list_rows) is distinct from 'array' or jsonb_array_length(list_rows) not between 1 and 100 then
    raise exception 'A list holds 1 to 100 records' using errcode = 'P0001', hint = 'too-many-records';
  end if;

  insert into public.rounds (team_id, title, columns)
    values (target_team, list_title, list_columns) returning id into new_round;
  insert into public.records (round_id, team_id, id, position, cells)
    select new_round, target_team, item ->> 'id', at, item -> 'cells'
    from jsonb_array_elements(list_rows) with ordinality as listed (item, at);
  return new_round;
end
$$;

revoke execute on function public.add_list(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.add_list(uuid, text, jsonb, jsonb) to authenticated;
