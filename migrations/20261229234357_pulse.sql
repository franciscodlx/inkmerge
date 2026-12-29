-- Lets the uptime check prove that a query reaches Postgres. It touches no table and tells nothing,
-- because it needs no account.
create function public.pulse() returns timestamptz
language sql volatile set search_path = ''
as $$ select now() $$;

revoke execute on function public.pulse() from public;
grant execute on function public.pulse() to anon, authenticated;
