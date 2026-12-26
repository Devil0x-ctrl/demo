-- HR SaaS UK: initial multi-tenant foundation
-- Apply through Supabase SQL Editor or Supabase CLI migrations.
-- All timestamps are stored as timestamptz; date-only employment dates use date.

create extension if not exists pgcrypto;

create type public.org_role as enum ('owner', 'admin', 'hr_manager', 'manager', 'employee', 'payroll');
create type public.employment_status as enum ('active', 'probation', 'notice_period', 'leave_of_absence', 'terminated');
create type public.contract_type as enum ('permanent', 'fixed_term', 'part_time', 'temporary', 'zero_hours', 'casual', 'apprenticeship', 'self_employed');
create type public.pay_frequency as enum ('weekly', 'fortnightly', 'four_weekly', 'monthly');
create type public.leave_status as enum ('pending', 'approved', 'declined', 'cancelled');
create type public.timesheet_status as enum ('draft', 'submitted', 'approved', 'rejected');
create type public.pay_run_status as enum ('draft', 'review', 'approved', 'exported', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  legal_name text,
  company_number text,
  country_code char(2) not null default 'GB' check (country_code = 'GB'),
  currency_code char(3) not null default 'GBP' check (currency_code = 'GBP'),
  timezone text not null default 'Europe/London',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organisation_memberships (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'employee',
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  linked_user_id uuid references auth.users(id) on delete set null,
  employee_number text not null,
  first_name text not null,
  last_name text not null,
  preferred_name text,
  work_email text,
  personal_email text,
  phone text,
  date_of_birth date,
  start_date date not null,
  end_date date,
  department text,
  job_title text not null,
  location text,
  employment_status public.employment_status not null default 'active',
  manager_employee_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, employee_number),
  unique (organisation_id, id),
  foreign key (organisation_id, manager_employee_id) references public.employees(organisation_id, id) on delete set null (manager_employee_id),
  check (end_date is null or end_date >= start_date)
);

create unique index employees_linked_user_per_org
  on public.employees (organisation_id, linked_user_id)
  where linked_user_id is not null;

create table public.employment_contracts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  contract_type public.contract_type not null,
  start_date date not null,
  end_date date,
  pay_frequency public.pay_frequency not null default 'monthly',
  contracted_hours numeric(7,2) check (contracted_hours is null or contracted_hours >= 0),
  annual_salary numeric(12,2) check (annual_salary is null or annual_salary >= 0),
  hourly_rate numeric(9,2) check (hourly_rate is null or hourly_rate >= 0),
  currency_code char(3) not null default 'GBP' check (currency_code = 'GBP'),
  document_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (annual_salary is null or hourly_rate is null),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  unpaid_break_minutes integer not null default 0 check (unpaid_break_minutes between 0 and 720),
  location text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (organisation_id, id),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.timesheets (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  shift_id uuid,
  work_date date not null,
  clock_in timestamptz,
  clock_out timestamptz,
  break_minutes integer not null default 0 check (break_minutes between 0 and 720),
  recorded_minutes integer generated always as (
    case when clock_in is not null and clock_out is not null
      then greatest(0, floor(extract(epoch from (clock_out - clock_in)) / 60)::integer - break_minutes)
      else null end
  ) stored,
  status public.timesheet_status not null default 'draft',
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((clock_in is null and clock_out is null) or (clock_in is not null and clock_out is not null and clock_out > clock_in)),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade,
  foreign key (organisation_id, shift_id) references public.shifts(organisation_id, id) on delete set null (shift_id)
);

create table public.leave_types (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  is_paid boolean not null default true,
  requires_approval boolean not null default true,
  annual_allowance_days numeric(6,2) check (annual_allowance_days is null or annual_allowance_days >= 0),
  created_at timestamptz not null default now(),
  unique (organisation_id, name),
  unique (organisation_id, id)
);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  leave_type_id uuid not null,
  starts_on date not null,
  ends_on date not null,
  requested_days numeric(6,2) not null check (requested_days > 0),
  reason text,
  status public.leave_status not null default 'pending',
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade,
  foreign key (organisation_id, leave_type_id) references public.leave_types(organisation_id, id)
);

create table public.pay_rates (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  effective_from date not null,
  effective_to date,
  hourly_rate numeric(9,2) check (hourly_rate is null or hourly_rate >= 0),
  annual_salary numeric(12,2) check (annual_salary is null or annual_salary >= 0),
  pay_frequency public.pay_frequency not null default 'monthly',
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from),
  check (num_nonnulls(hourly_rate, annual_salary) = 1),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.pay_runs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  pay_date date not null,
  status public.pay_run_status not null default 'draft',
  notes text,
  created_by uuid references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start),
  unique (organisation_id, period_start, period_end),
  unique (organisation_id, id)
);

create table public.pay_run_items (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  pay_run_id uuid not null,
  employee_id uuid not null,
  gross_pay numeric(12,2) not null default 0 check (gross_pay >= 0),
  pension_deduction numeric(12,2) not null default 0 check (pension_deduction >= 0),
  other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (pay_run_id, employee_id),
  foreign key (organisation_id, pay_run_id) references public.pay_runs(organisation_id, id) on delete cascade,
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete restrict
);

create table public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  employee_id uuid not null,
  title text not null,
  category text not null,
  storage_path text not null,
  expires_on date,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade
);

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  role_title text not null,
  stage text not null default 'applied',
  source text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index employees_org_status_idx on public.employees (organisation_id, employment_status);
create index employees_org_name_idx on public.employees (organisation_id, last_name, first_name);
create index shifts_org_start_idx on public.shifts (organisation_id, starts_at);
create index timesheets_org_date_idx on public.timesheets (organisation_id, work_date);
create index leave_requests_org_status_idx on public.leave_requests (organisation_id, status, starts_on);
create index pay_runs_org_period_idx on public.pay_runs (organisation_id, period_start desc);
create index audit_logs_org_created_idx on public.audit_logs (organisation_id, created_at desc);

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_memberships m
    where m.organisation_id = target_org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_org_role(target_org uuid, allowed_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_memberships m
    where m.organisation_id = target_org
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
  );
$$;

create or replace function public.create_organisation(org_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_org_id uuid;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if length(trim(coalesce(org_name, ''))) < 2 then
    raise exception 'Organisation name must contain at least 2 characters';
  end if;

  insert into public.organisations (name, created_by)
  values (trim(org_name), current_user_id)
  returning id into new_org_id;

  insert into public.organisation_memberships (organisation_id, user_id, role)
  values (new_org_id, current_user_id, 'owner');

  return new_org_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.organisation_memberships enable row level security;
alter table public.employees enable row level security;
alter table public.employment_contracts enable row level security;
alter table public.shifts enable row level security;
alter table public.timesheets enable row level security;
alter table public.leave_types enable row level security;
alter table public.leave_requests enable row level security;
alter table public.pay_rates enable row level security;
alter table public.pay_runs enable row level security;
alter table public.pay_run_items enable row level security;
alter table public.employee_documents enable row level security;
alter table public.candidates enable row level security;
alter table public.audit_logs enable row level security;

create policy "Profiles can be viewed by the account owner" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Profiles can be updated by the account owner" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Members can view their organisations" on public.organisations
  for select to authenticated using (public.is_org_member(id));
create policy "Owners and admins can update organisations" on public.organisations
  for update to authenticated using (public.has_org_role(id, array['owner','admin']::public.org_role[]))
  with check (public.has_org_role(id, array['owner','admin']::public.org_role[]));

create policy "Members can view memberships in their organisations" on public.organisation_memberships
  for select to authenticated using (public.is_org_member(organisation_id));
create policy "Owners can manage all memberships" on public.organisation_memberships
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner']::public.org_role[]));
create policy "Admins can manage non-owner memberships" on public.organisation_memberships
  for all to authenticated
  using (public.has_org_role(organisation_id, array['admin']::public.org_role[]) and role <> 'owner')
  with check (public.has_org_role(organisation_id, array['admin']::public.org_role[]) and role <> 'owner');

create policy "HR roles and employees can read employee records" on public.employees
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      linked_user_id = (select auth.uid())
      or public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    )
  );
create policy "HR roles can insert employees" on public.employees
  for insert to authenticated with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));
create policy "HR roles can update employees" on public.employees
  for update to authenticated using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));
create policy "Admins can delete employees" on public.employees
  for delete to authenticated using (public.has_org_role(organisation_id, array['owner','admin']::public.org_role[]));

create policy "Members can read contracts" on public.employment_contracts
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[]));
create policy "HR roles can manage contracts" on public.employment_contracts
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "Employees and managers can read shifts" on public.shifts
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[])
      or exists (
        select 1 from public.employees e
        where e.id = shifts.employee_id and e.linked_user_id = (select auth.uid())
      )
    )
  );
create policy "Managers can manage shifts" on public.shifts
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]));

create policy "Employees and managers can read timesheets" on public.timesheets
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[])
      or exists (
        select 1 from public.employees e
        where e.id = timesheets.employee_id and e.linked_user_id = (select auth.uid())
      )
    )
  );
create policy "Employees can submit their own timesheets" on public.timesheets
  for insert to authenticated
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[])
    or exists (
      select 1 from public.employees e
      where e.id = timesheets.employee_id and e.organisation_id = timesheets.organisation_id
        and e.linked_user_id = (select auth.uid())
    )
  );
create policy "Managers can review timesheets" on public.timesheets
  for update to authenticated using (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]));

create policy "Members can read leave types" on public.leave_types
  for select to authenticated using (public.is_org_member(organisation_id));
create policy "HR roles can manage leave types" on public.leave_types
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "Employees and managers can read leave requests" on public.leave_requests
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[])
      or exists (
        select 1 from public.employees e
        where e.id = leave_requests.employee_id and e.linked_user_id = (select auth.uid())
      )
    )
  );
create policy "Employees can request their own leave" on public.leave_requests
  for insert to authenticated
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[])
    or exists (
      select 1 from public.employees e
      where e.id = leave_requests.employee_id and e.organisation_id = leave_requests.organisation_id
        and e.linked_user_id = (select auth.uid())
    )
  );
create policy "Managers can review leave requests" on public.leave_requests
  for update to authenticated using (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager','manager']::public.org_role[]));

create policy "Payroll roles can read pay rates" on public.pay_rates
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[]));
create policy "Payroll roles can manage pay rates" on public.pay_rates
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]));

create policy "Payroll roles can read pay runs" on public.pay_runs
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]));
create policy "Payroll roles can manage pay runs" on public.pay_runs
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]));

create policy "Payroll roles can read pay run items" on public.pay_run_items
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]));
create policy "Payroll roles can manage pay run items" on public.pay_run_items
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','payroll']::public.org_role[]));

create policy "HR roles can access employee documents" on public.employee_documents
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "HR roles can manage candidates" on public.candidates
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

create policy "Admins can view audit logs" on public.audit_logs
  for select to authenticated using (public.has_org_role(organisation_id, array['owner','admin']::public.org_role[]));
create policy "Members can write audit logs" on public.audit_logs
  for insert to authenticated
  with check (
    public.is_org_member(organisation_id)
    and (actor_user_id is null or actor_user_id = (select auth.uid()))
  );

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, public.org_role[]) from public, anon;
revoke all on function public.create_organisation(text) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.org_role[]) to authenticated;
grant execute on function public.create_organisation(text) to authenticated;

-- Storage bucket creation is intentionally handled separately in setup instructions.
-- Do not store right-to-work identity document numbers or bank details in general employee fields.
