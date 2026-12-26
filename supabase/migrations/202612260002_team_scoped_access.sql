-- Team-scoped manager access hardening.
-- Managers may access only employees explicitly assigned to them through manager_employee_id.
-- Organisation-wide HR/admin roles retain their existing organisation-level access.

create or replace function public.manages_employee(target_org uuid, target_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.employees employee
    join public.employees manager
      on manager.organisation_id = employee.organisation_id
     and manager.id = employee.manager_employee_id
    join public.organisation_memberships membership
      on membership.organisation_id = employee.organisation_id
     and membership.user_id = manager.linked_user_id
    where employee.organisation_id = target_org
      and employee.id = target_employee
      and manager.linked_user_id = (select auth.uid())
      and membership.role = 'manager'
  );
$$;

revoke all on function public.manages_employee(uuid, uuid) from public, anon;
grant execute on function public.manages_employee(uuid, uuid) to authenticated;

drop policy if exists "HR roles and employees can read employee records" on public.employees;
create policy "People can read permitted employee records" on public.employees
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      linked_user_id = (select auth.uid())
      or public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
      or (
        public.has_org_role(organisation_id, array['manager']::public.org_role[])
        and public.manages_employee(organisation_id, id)
      )
    )
  );

drop policy if exists "Employees and managers can read shifts" on public.shifts;
create policy "People can read permitted shifts" on public.shifts
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
      or (
        public.has_org_role(organisation_id, array['manager']::public.org_role[])
        and public.manages_employee(organisation_id, employee_id)
      )
      or exists (
        select 1 from public.employees e
        where e.id = shifts.employee_id
          and e.organisation_id = shifts.organisation_id
          and e.linked_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Managers can manage shifts" on public.shifts;
create policy "Authorised people can manage shifts" on public.shifts
  for all to authenticated
  using (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  )
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  );

drop policy if exists "Employees and managers can read timesheets" on public.timesheets;
create policy "People can read permitted timesheets" on public.timesheets
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[])
      or (
        public.has_org_role(organisation_id, array['manager']::public.org_role[])
        and public.manages_employee(organisation_id, employee_id)
      )
      or exists (
        select 1 from public.employees e
        where e.id = timesheets.employee_id
          and e.organisation_id = timesheets.organisation_id
          and e.linked_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Employees can submit their own timesheets" on public.timesheets;
create policy "Employees and managers can create permitted timesheets" on public.timesheets
  for insert to authenticated
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
    or exists (
      select 1 from public.employees e
      where e.id = timesheets.employee_id
        and e.organisation_id = timesheets.organisation_id
        and e.linked_user_id = (select auth.uid())
    )
  );

drop policy if exists "Managers can review timesheets" on public.timesheets;
create policy "Authorised people can review permitted timesheets" on public.timesheets
  for update to authenticated
  using (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  )
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager','payroll']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  );

drop policy if exists "Employees and managers can read leave requests" on public.leave_requests;
create policy "People can read permitted leave requests" on public.leave_requests
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (
      public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
      or (
        public.has_org_role(organisation_id, array['manager']::public.org_role[])
        and public.manages_employee(organisation_id, employee_id)
      )
      or exists (
        select 1 from public.employees e
        where e.id = leave_requests.employee_id
          and e.organisation_id = leave_requests.organisation_id
          and e.linked_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Employees can request their own leave" on public.leave_requests;
create policy "People can create permitted leave requests" on public.leave_requests
  for insert to authenticated
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
    or exists (
      select 1 from public.employees e
      where e.id = leave_requests.employee_id
        and e.organisation_id = leave_requests.organisation_id
        and e.linked_user_id = (select auth.uid())
    )
  );

drop policy if exists "Managers can review leave requests" on public.leave_requests;
create policy "Authorised people can review permitted leave requests" on public.leave_requests
  for update to authenticated
  using (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  )
  with check (
    public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[])
    or (
      public.has_org_role(organisation_id, array['manager']::public.org_role[])
      and public.manages_employee(organisation_id, employee_id)
    )
  );
