-- Without a name, sign-up uses the start of the email address. Teammates should not learn it from history.
create or replace function private.my_name() returns text
language sql stable set search_path = ''
as $$
  select nullif(nullif(left(btrim(auth.jwt() ->> 'name'), 120), ''), split_part(auth.jwt() ->> 'email', '@', 1))
$$;
