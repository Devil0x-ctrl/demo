-- Nobody can be marked as working without a right-to-work check, unless someone in HR says why.
-- The name and date are written here, so they cannot be made up, and the reason cannot be changed later.
create or replace function public.guard_contractor_start()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  kept constant text[] := array['start_reason', 'start_reason_by', 'start_reason_on'];
  today constant text := to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD');
  reason text := trim(coalesce(new.data ->> 'start_reason', ''));
  person text;
begin
  if new.module <> 'contractors' then
    return new;
  end if;
  if new.status = 'working' and (tg_op = 'INSERT' or old.status <> 'working') then
    if length(reason) >= 10 then
      select coalesce(
        (select trim(e.first_name || ' ' || e.last_name) from public.employees e
          where e.organisation_id = new.organisation_id and e.linked_user_id = auth.uid() limit 1),
        (select u.email from auth.users u where u.id = auth.uid())
      ) into person;
      new.data := new.data || jsonb_build_object(
        'start_reason', left(reason, 500), 'start_reason_by', coalesce(person, 'Unknown'), 'start_reason_on', today);
    elsif coalesce(new.data ->> 'work_check', '') <> 'yes'
      or nullif(new.data ->> 'permission_ends', '') < today
    then
      raise exception 'Record the right-to-work check first, or say why they must start without it' using errcode = '22023';
    else
      new.data := new.data - kept;
    end if;
  elsif tg_op = 'UPDATE' then
    new.data := (new.data - kept) || (
      select coalesce(jsonb_object_agg(f.key, f.value), '{}'::jsonb) from jsonb_each(old.data) f where f.key = any (kept)
    );
  else
    new.data := new.data - kept;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_contractor_start() from public, anon, authenticated;
create trigger people_records_start_check before insert or update on public.people_records
  for each row execute function public.guard_contractor_start();

-- Lets the app say whether this database has the latest update. It holds nothing private.
create or replace function public.database_version()
returns integer language sql immutable set search_path = '' as $$ select 17 $$;
revoke all on function public.database_version() from public;
grant execute on function public.database_version() to anon, authenticated;
