-- Live workspace: closes self-approval gaps, adds the remaining HR modules, invitations,
-- automatic audit events, private document storage and a daily AI allowance.

-- ---------------------------------------------------------------------------
-- 1. Shifts and timesheets
-- ---------------------------------------------------------------------------
create type public.shift_status as enum ('draft', 'published', 'cancelled');

alter table public.shifts
  add column status public.shift_status not null default 'draft',
  add column role_title text;

alter table public.timesheets add column task text;

-- The original check rejected a clock-in without a clock-out, so nobody could clock in.
do $$
declare
  constraint_name text;
begin
  select conname into constraint_name
  from pg_constraint
  where conrelid = 'public.timesheets'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%clock_out > clock_in%';
  if constraint_name is not null then
    execute format('alter table public.timesheets drop constraint %I', constraint_name);
  end if;
end;
$$;

alter table public.timesheets add constraint timesheets_clock_order_check
  check (clock_out is null or (clock_in is not null and clock_out > clock_in));

create unique index timesheets_one_open_clock_per_employee
  on public.timesheets (employee_id)
  where clock_in is not null and clock_out is null;

-- ---------------------------------------------------------------------------
-- 2. Remaining HR modules
-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  spent_on date not null,
  category text not null,
  description text not null,
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected', 'paid')),
  review_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.onboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  phase text not null default 'onboarding' check (phase in ('onboarding', 'offboarding')),
  title text not null,
  due_on date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.performance_goals (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  title text not null,
  due_on date,
  progress integer not null default 0 check (progress between 0 and 100),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.right_to_work_checks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  permission text not null,
  checked_on date,
  expires_on date,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.benefits (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  category text not null,
  provider text,
  eligibility text,
  monthly_cost numeric(10,2) check (monthly_cost is null or monthly_cost >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.policies (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  title text not null,
  category text not null,
  version text not null default '1.0',
  body text not null default '',
  effective_from date,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now()
);

-- Nobody can be their own line manager, which would let them approve their own requests.
alter table public.employees add constraint employees_not_own_manager check (manager_employee_id is distinct from id);

create index expenses_org_status_idx on public.expenses (organisation_id, status);
create index onboarding_tasks_org_employee_idx on public.onboarding_tasks (organisation_id, employee_id);
create index performance_goals_org_employee_idx on public.performance_goals (organisation_id, employee_id);
create index right_to_work_org_expiry_idx on public.right_to_work_checks (organisation_id, expires_on);

-- ---------------------------------------------------------------------------
-- 3. Access helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_own_employee(target_org uuid, target_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_org_member(target_org) and exists (
    select 1 from public.employees e
    where e.organisation_id = target_org and e.id = target_employee
      and e.linked_user_id = (select auth.uid())
  );
$$;

-- HR for the whole organisation, or a line manager for a direct report.
create or replace function public.can_review_employee(target_org uuid, target_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org, array['owner','admin','hr_manager']::public.org_role[])
    or public.manages_employee(target_org, target_employee);
$$;

revoke all on function public.is_own_employee(uuid, uuid) from public, anon;
revoke all on function public.can_review_employee(uuid, uuid) from public, anon;
grant execute on function public.is_own_employee(uuid, uuid) to authenticated;
grant execute on function public.can_review_employee(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Policies: close self-approval gaps on existing tables
-- ---------------------------------------------------------------------------
drop policy "People can read permitted employee records" on public.employees;
create policy "People can read permitted employee records" on public.employees
  for select to authenticated
  using (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[])
    or (linked_user_id = (select auth.uid()) and public.is_org_member(organisation_id))
    or public.manages_employee(organisation_id, id)
  );

-- Drafts are for planners only: employees see a shift once it is published.
drop policy "People can read permitted shifts" on public.shifts;
create policy "People can read permitted shifts" on public.shifts
  for select to authenticated
  using (
    public.can_review_employee(organisation_id, employee_id)
    or (status <> 'draft' and public.is_own_employee(organisation_id, employee_id))
  );

-- Previously an employee could insert a timesheet or leave request that was already approved.
drop policy "Employees and managers can create permitted timesheets" on public.timesheets;
create policy "Employees and managers can create permitted timesheets" on public.timesheets
  for insert to authenticated
  with check (
    public.can_review_employee(organisation_id, employee_id)
    or (
      public.is_own_employee(organisation_id, employee_id)
      and status in ('draft', 'submitted') and reviewed_by is null and reviewed_at is null
    )
  );
create policy "Employees can edit their own open timesheets" on public.timesheets
  for update to authenticated
  using (public.is_own_employee(organisation_id, employee_id) and status in ('draft', 'rejected'))
  with check (
    public.is_own_employee(organisation_id, employee_id)
    and status in ('draft', 'submitted') and reviewed_by is null and reviewed_at is null
  );

drop policy "People can create permitted leave requests" on public.leave_requests;
create policy "People can create permitted leave requests" on public.leave_requests
  for insert to authenticated
  with check (
    public.can_review_employee(organisation_id, employee_id)
    or (
      public.is_own_employee(organisation_id, employee_id)
      and status = 'pending' and reviewed_by is null and reviewed_at is null
    )
  );
create policy "Employees can cancel their own pending leave" on public.leave_requests
  for update to authenticated
  using (public.is_own_employee(organisation_id, employee_id) and status = 'pending')
  with check (public.is_own_employee(organisation_id, employee_id) and status = 'cancelled');

-- ---------------------------------------------------------------------------
-- 5. Policies: new tables
-- ---------------------------------------------------------------------------
alter table public.expenses enable row level security;
alter table public.onboarding_tasks enable row level security;
alter table public.performance_goals enable row level security;
alter table public.right_to_work_checks enable row level security;
alter table public.benefits enable row level security;
alter table public.policies enable row level security;

create policy "People can read permitted expenses" on public.expenses
  for select to authenticated
  using (
    public.can_review_employee(organisation_id, employee_id)
    or public.is_own_employee(organisation_id, employee_id)
    or public.has_org_role(organisation_id, array['payroll']::public.org_role[])
  );
create policy "People can create permitted expenses" on public.expenses
  for insert to authenticated
  with check (
    public.can_review_employee(organisation_id, employee_id)
    or (
      public.is_own_employee(organisation_id, employee_id)
      and status = 'submitted' and reviewed_by is null and reviewed_at is null
    )
  );
create policy "Authorised people can review expenses" on public.expenses
  for update to authenticated
  using (
    public.can_review_employee(organisation_id, employee_id)
    or public.has_org_role(organisation_id, array['payroll']::public.org_role[])
  )
  with check (
    public.can_review_employee(organisation_id, employee_id)
    or public.has_org_role(organisation_id, array['payroll']::public.org_role[])
  );

create policy "Authorised people can manage onboarding" on public.onboarding_tasks
  for all to authenticated
  using (public.can_review_employee(organisation_id, employee_id))
  with check (public.can_review_employee(organisation_id, employee_id));
create policy "Employees can read their own onboarding" on public.onboarding_tasks
  for select to authenticated using (public.is_own_employee(organisation_id, employee_id));

create policy "Authorised people can manage goals" on public.performance_goals
  for all to authenticated
  using (public.can_review_employee(organisation_id, employee_id))
  with check (public.can_review_employee(organisation_id, employee_id));
create policy "Employees can read their own goals" on public.performance_goals
  for select to authenticated using (public.is_own_employee(organisation_id, employee_id));

create policy "HR roles can manage right to work checks" on public.right_to_work_checks
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "Members can read benefits" on public.benefits
  for select to authenticated using (public.is_org_member(organisation_id));
create policy "HR roles can manage benefits" on public.benefits
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "Members can read published policies" on public.policies
  for select to authenticated using (status = 'published' and public.is_org_member(organisation_id));
create policy "HR roles can manage policies" on public.policies
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

-- ---------------------------------------------------------------------------
-- 6. Default leave types for every new organisation
-- ---------------------------------------------------------------------------
create or replace function public.seed_leave_types()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.leave_types (organisation_id, name, is_paid, annual_allowance_days)
  values
    (new.id, 'Annual leave', true, 28),
    (new.id, 'Sick leave', true, null),
    (new.id, 'Unpaid leave', false, null),
    (new.id, 'Family / dependant', false, null),
    (new.id, 'Other', false, null);
  return new;
end;
$$;
revoke all on function public.seed_leave_types() from public, anon, authenticated;
create trigger organisations_seed_leave_types
  after insert on public.organisations
  for each row execute function public.seed_leave_types();

-- ---------------------------------------------------------------------------
-- 7. Invitations and members
-- ---------------------------------------------------------------------------
create table public.organisation_invites (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and position('@' in email) > 1),
  role public.org_role not null check (role <> 'owner'),
  employee_id uuid,
  invited_by uuid not null default auth.uid() references auth.users(id),
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now(),
  unique (organisation_id, email),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);
alter table public.organisation_invites enable row level security;
create policy "Admins can manage invites" on public.organisation_invites
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin']::public.org_role[]));

-- Only a confirmed email address can claim an invitation.
create or replace function public.accept_my_invites()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  confirmed_email text;
  invite record;
  accepted integer := 0;
begin
  select lower(u.email) into confirmed_email
  from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
  if confirmed_email is null then
    return 0;
  end if;

  for invite in
    select * from public.organisation_invites i
    where i.email = confirmed_email and i.expires_at > now()
  loop
    insert into public.organisation_memberships (organisation_id, user_id, role)
    values (invite.organisation_id, (select auth.uid()), invite.role)
    on conflict (organisation_id, user_id) do nothing;

    if invite.employee_id is not null then
      update public.employees e
      set linked_user_id = (select auth.uid())
      where e.organisation_id = invite.organisation_id and e.id = invite.employee_id
        and e.linked_user_id is null
        and not exists (
          select 1 from public.employees x
          where x.organisation_id = invite.organisation_id and x.linked_user_id = (select auth.uid())
        );
    end if;

    delete from public.organisation_invites i where i.id = invite.id;
    accepted := accepted + 1;
  end loop;
  return accepted;
end;
$$;

create or replace function public.list_organisation_members(target_org uuid)
returns table (membership_id uuid, user_id uuid, full_name text, email text, role public.org_role)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_org_role(target_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Not allowed';
  end if;
  return query
    select m.id, m.user_id, p.full_name, u.email::text, m.role
    from public.organisation_memberships m
    join auth.users u on u.id = m.user_id
    left join public.profiles p on p.id = m.user_id
    where m.organisation_id = target_org
    order by m.created_at;
end;
$$;

revoke all on function public.accept_my_invites() from public, anon;
revoke all on function public.list_organisation_members(uuid) from public, anon;
grant execute on function public.accept_my_invites() to authenticated;
grant execute on function public.list_organisation_members(uuid) to authenticated;

-- An organisation must always keep at least one owner.
create or replace function public.keep_one_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner'
    and (tg_op = 'DELETE' or new.role <> 'owner')
    and exists (select 1 from public.organisations o where o.id = old.organisation_id)
    and not exists (
      select 1 from public.organisation_memberships m
      where m.organisation_id = old.organisation_id and m.role = 'owner' and m.id <> old.id
    )
  then
    raise exception 'An organisation must have at least one owner';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke all on function public.keep_one_owner() from public, anon, authenticated;
create trigger memberships_keep_one_owner
  before update or delete on public.organisation_memberships
  for each row execute function public.keep_one_owner();

-- ---------------------------------------------------------------------------
-- 8. Audit events are written by the database, so they cannot be forged or skipped
-- ---------------------------------------------------------------------------
drop policy "Members can write audit logs" on public.audit_logs;

create or replace function public.write_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  record_data jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  target_org uuid := (record_data ->> 'organisation_id')::uuid;
  event_details jsonb := '{}'::jsonb;
begin
  -- Skip rows removed because their whole organisation is being deleted.
  if not exists (select 1 from public.organisations o where o.id = target_org) then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    -- Field names only: values may be sensitive.
    select jsonb_build_object('changed', coalesce(jsonb_agg(n.key), '[]'::jsonb)) into event_details
    from jsonb_each(to_jsonb(new)) n
    where n.value is distinct from (to_jsonb(old) -> n.key) and n.key <> 'updated_at';
  end if;
  if record_data ? 'status' then
    event_details := event_details || jsonb_build_object('status', record_data -> 'status');
  end if;
  insert into public.audit_logs (organisation_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_org, (select auth.uid()), lower(tg_op), tg_table_name, record_data ->> 'id', event_details);
  return null;
end;
$$;
revoke all on function public.write_audit_event() from public, anon, authenticated;

do $$
declare
  audited text;
begin
  foreach audited in array array[
    'employees', 'employment_contracts', 'leave_requests', 'timesheets', 'pay_rates', 'pay_runs', 'expenses',
    'employee_documents', 'right_to_work_checks', 'organisation_memberships', 'organisation_invites'
  ]
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.write_audit_event()',
      audited || '_audit', audited
    );
  end loop;
end;
$$;

-- An approved pay run is locked.
create or replace function public.lock_approved_pay_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  run_id uuid := case when tg_op = 'DELETE' then old.pay_run_id else new.pay_run_id end;
begin
  if exists (select 1 from public.pay_runs r where r.id = run_id and r.status in ('approved', 'exported')) then
    raise exception 'This pay run is approved and can no longer be changed';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke all on function public.lock_approved_pay_items() from public, anon, authenticated;
create trigger pay_run_items_lock
  before insert or update or delete on public.pay_run_items
  for each row execute function public.lock_approved_pay_items();

-- ---------------------------------------------------------------------------
-- 9. Daily AI allowance per organisation
-- ---------------------------------------------------------------------------
create table public.ai_usage (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  used_on date not null default current_date,
  requests integer not null default 0,
  primary key (organisation_id, used_on)
);
alter table public.ai_usage enable row level security;
create policy "Admins can view AI usage" on public.ai_usage
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin']::public.org_role[]));

create or replace function public.use_ai_request(target_org uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  daily_limit constant integer := 200;
  used integer;
begin
  if not public.is_org_member(target_org) then
    raise exception 'Not allowed';
  end if;
  insert into public.ai_usage as usage (organisation_id, used_on, requests)
  values (target_org, current_date, 1)
  on conflict (organisation_id, used_on)
    do update set requests = usage.requests + 1 where usage.requests < daily_limit
  returning requests into used;
  return used is not null;
end;
$$;
revoke all on function public.use_ai_request(uuid) from public, anon;
grant execute on function public.use_ai_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Private document storage. Files live under <organisation id>/<employee id>/<file>.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('employee-documents', 'employee-documents', false, 10485760)
on conflict (id) do nothing;

create or replace function public.can_access_document_path(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return public.has_org_role(
    split_part(object_name, '/', 1)::uuid,
    array['owner','admin','hr_manager']::public.org_role[]
  );
exception when invalid_text_representation then
  return false;
end;
$$;
revoke all on function public.can_access_document_path(text) from public, anon;
grant execute on function public.can_access_document_path(text) to authenticated;

create policy "HR can read employee files" on storage.objects
  for select to authenticated
  using (bucket_id = 'employee-documents' and public.can_access_document_path(name));
create policy "HR can upload employee files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'employee-documents' and public.can_access_document_path(name));
create policy "HR can delete employee files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'employee-documents' and public.can_access_document_path(name));

-- ---------------------------------------------------------------------------
-- 11. API access. Row Level Security above decides which rows each person gets.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_logs, public.ai_usage from authenticated;
