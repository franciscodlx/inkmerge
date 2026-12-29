-- Reading handwriting costs money, so every reading is counted before the model is called.
-- One row per person and day, plus one row, '*', for everybody together.

create table private.reading_counts (
  day  date not null,
  who  text not null,
  used integer not null check (used > 0),
  primary key (day, who)
);
-- Nobody reads or writes it directly: only the function below does.
alter table private.reading_counts enable row level security;

-- True when this person may have one more note read today. The count stays even if the model then
-- fails, because a failed call can be billed too.
create function public.take_reading() returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  per_person constant integer := 40;
  per_day constant integer := 300;
  me text := auth.uid();
  today date := (now() at time zone 'utc')::date;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- One at a time, so two readings can never both take the last place.
  perform pg_advisory_xact_lock(hashtextextended('take_reading', 0));
  if coalesce((select used from private.reading_counts where day = today and who = me), 0) >= per_person
    or coalesce((select used from private.reading_counts where day = today and who = '*'), 0) >= per_day then
    return false;
  end if;
  delete from private.reading_counts where day < today - 7;
  insert into private.reading_counts as counted (day, who, used)
    values (today, me, 1), (today, '*', 1)
    on conflict (day, who) do update set used = counted.used + 1;
  return true;
end
$$;

revoke execute on function public.take_reading() from public, anon;
grant execute on function public.take_reading() to authenticated;
