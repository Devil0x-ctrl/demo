-- Makes large companies fast, and closes gaps in who can approve, who can log in and what stays locked.

-- ---------------------------------------------------------------------------
-- 1. Logins stop after someone's last day. The owner is left out, so nobody can lock them out of their own company.
-- ---------------------------------------------------------------------------
create or replace function public.my_memberships()
returns table (organisation_id uuid, role public.org_role)
language sql stable security definer set search_path = '' as $$
  select m.organisation_id, m.role from public.organisation_memberships m
  where m.user_id = (select auth.uid())
    and (m.role = 'owner' or not exists (
      select 1 from public.employees e
      where e.organisation_id = m.organisation_id and e.linked_user_id = m.user_id
        and e.employment_status = 'terminated'
        and (e.end_date is null or e.end_date < (now() at time zone 'Europe/London')::date)
    ));
$$;

create or replace function public.has_org_role(target_org uuid, allowed_roles public.org_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.my_memberships() m where m.organisation_id = target_org and m.role = any(allowed_roles)
  );
$$;

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.my_memberships() m where m.organisation_id = target_org);
$$;

create or replace function public.manages_employee(target_org uuid, target_employee uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees employee
    join public.employees manager
      on manager.organisation_id = employee.organisation_id and manager.id = employee.manager_employee_id
    join public.my_memberships() membership on membership.organisation_id = employee.organisation_id
    where employee.organisation_id = target_org and employee.id = target_employee
      and manager.linked_user_id = (select auth.uid()) and membership.role = 'manager'
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. The same questions, answered once for a whole page of records instead of once for every record
-- ---------------------------------------------------------------------------
create or replace function public.orgs_with_role(allowed_roles public.org_role[])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.organisation_id from public.my_memberships() m where m.role = any(allowed_roles);
$$;

create or replace function public.my_orgs()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.organisation_id from public.my_memberships() m;
$$;

create or replace function public.my_employee_records()
returns table (organisation_id uuid, employee_id uuid)
language sql stable security definer set search_path = '' as $$
  select e.organisation_id, e.id from public.employees e
  join public.my_memberships() m on m.organisation_id = e.organisation_id
  where e.linked_user_id = (select auth.uid());
$$;

create or replace function public.my_team()
returns table (organisation_id uuid, employee_id uuid)
language sql stable security definer set search_path = '' as $$
  select employee.organisation_id, employee.id from public.employees employee
  join public.employees manager
    on manager.organisation_id = employee.organisation_id and manager.id = employee.manager_employee_id
  join public.my_memberships() m on m.organisation_id = employee.organisation_id and m.role = 'manager'
  where manager.linked_user_id = (select auth.uid());
$$;

do $$
declare
  signature text;
begin
  foreach signature in array array[
    'my_memberships()', 'orgs_with_role(public.org_role[])', 'my_orgs()', 'my_employee_records()', 'my_team()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', signature);
    execute format('grant execute on function public.%s to authenticated', signature);
  end loop;
end;
$$;

-- These two also looked inside another table for every record.
alter policy "People can read permitted leave requests" on public.leave_requests
  using (public.can_review_employee(organisation_id, employee_id) or public.is_own_employee(organisation_id, employee_id));
alter policy "People can read permitted timesheets" on public.timesheets
  using (
    public.can_review_employee(organisation_id, employee_id) or public.is_own_employee(organisation_id, employee_id)
    or public.has_org_role(organisation_id, array['payroll']::public.org_role[])
  );

-- Rewrites every rule to the faster form. The rules themselves stay exactly the same.
do $$
declare
  rule record;
  check_text text;
  using_text text;
  roles record;

begin
  -- With an empty path, Postgres writes out the full name of every function, so the patterns below are exact.
  perform set_config('search_path', '', true);
  for rule in select tablename, policyname, qual, with_check from pg_catalog.pg_policies where schemaname = 'public' loop
    using_text := rule.qual;
    check_text := rule.with_check;
    for roles in
      select * from (values
        ('can_review_employee\(organisation_id, (\w+)\)',
         '(public.can_manage_hr(organisation_id) OR public.manages_employee(organisation_id, \1))'),
        ('manages_employee\(organisation_id, (\w+)\)',
         '((organisation_id, \1) IN (SELECT t.organisation_id, t.employee_id FROM public.my_team() t))'),
        ('is_own_employee\(organisation_id, (\w+)\)',
         '((organisation_id, \1) IN (SELECT r.organisation_id, r.employee_id FROM public.my_employee_records() r))'),
        ('can_manage_hr\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''owner'',''admin'',''hr_manager'']::public.org_role[])))'),
        ('can_manage_work\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''owner'',''admin'',''hr_manager'',''manager'']::public.org_role[])))'),
        ('can_manage_finance\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''owner'',''admin'',''payroll'']::public.org_role[])))'),
        ('can_manage_ai\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''owner'',''admin'',''it'']::public.org_role[])))'),
        ('is_org_admin\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''owner'',''admin'']::public.org_role[])))'),
        ('is_legal\((\w+)\)',
         '(\1 IN (SELECT public.orgs_with_role(ARRAY[''legal'']::public.org_role[])))'),
        ('has_org_role\((\w+), (ARRAY\[[^]]*\])\)', '(\1 IN (SELECT public.orgs_with_role(\2)))'),
        ('is_org_member\((\w+)\)', '(\1 IN (SELECT public.my_orgs()))')
      ) as patterns(pattern, replacement)
    loop
      using_text := pg_catalog.regexp_replace(using_text, 'public\.' || roles.pattern, roles.replacement, 'g');
      check_text := pg_catalog.regexp_replace(check_text, 'public\.' || roles.pattern, roles.replacement, 'g');
    end loop;
    if using_text is distinct from rule.qual or check_text is distinct from rule.with_check then
      execute pg_catalog.format('alter policy %I on public.%I', rule.policyname, rule.tablename)
        || coalesce(' using (' || using_text || ')', '')
        || coalesce(' with check (' || check_text || ')', '');
    end if;
  end loop;
end;
$$;

-- Lets the app read a long list page by page without starting again each time.
create index if not exists shifts_org_id_idx on public.shifts (organisation_id, id);
create index if not exists timesheets_org_id_idx on public.timesheets (organisation_id, id);

-- ---------------------------------------------------------------------------
-- 3. Nobody approves their own leave, hours or expenses. The owner can, because there may be nobody above them.
-- ---------------------------------------------------------------------------
create or replace function public.block_own_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status::text in ('approved', 'paid')
    and exists (
      select 1 from public.employees e
      where e.organisation_id = new.organisation_id and e.id = new.employee_id
        and e.linked_user_id = (select auth.uid())
    )
    and not public.has_org_role(new.organisation_id, array['owner']::public.org_role[])
  then
    raise exception 'Someone else has to approve this, because it is yours' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.block_own_approval() from public, anon, authenticated;
create trigger leave_requests_own_approval before insert or update on public.leave_requests
  for each row execute function public.block_own_approval();
create trigger timesheets_own_approval before insert or update on public.timesheets
  for each row execute function public.block_own_approval();
create trigger expenses_own_approval before insert or update on public.expenses
  for each row execute function public.block_own_approval();

-- ---------------------------------------------------------------------------
-- 4. An approved pay run stays approved, and every change to an amount is logged
-- ---------------------------------------------------------------------------
create or replace function public.lock_approved_pay_runs()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status not in ('approved', 'exported') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    -- Closing the whole company still clears everything.
    if exists (select 1 from public.organisations o where o.id = old.organisation_id) then
      raise exception 'This pay run is approved and cannot be deleted' using errcode = '22023';
    end if;
    return old;
  end if;
  if new.status not in ('approved', 'exported') or (old.status = 'exported' and new.status = 'approved')
    or (new.organisation_id, new.period_start, new.period_end, new.pay_date)
      is distinct from (old.organisation_id, old.period_start, old.period_end, old.pay_date)
  then
    raise exception 'This pay run is approved and can no longer be changed' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.lock_approved_pay_runs() from public, anon, authenticated;
create trigger pay_runs_lock before update or delete on public.pay_runs
  for each row execute function public.lock_approved_pay_runs();

create or replace function public.lock_approved_pay_items()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.pay_runs r
    where r.status in ('approved', 'exported')
      and ((tg_op <> 'INSERT' and r.id = old.pay_run_id) or (tg_op <> 'DELETE' and r.id = new.pay_run_id))
      and exists (select 1 from public.organisations o where o.id = r.organisation_id)
  ) then
    raise exception 'This pay run is approved and can no longer be changed' using errcode = '22023';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.lock_approved_pay_items() from public, anon, authenticated;
create trigger pay_run_items_audit after insert or update or delete on public.pay_run_items
  for each row execute function public.write_audit_event();
