-- Signing up is open to anyone who finds the site. Creating a company is not: the site's owner lists who may.
-- Everyone else needs an invitation, and sees nothing until they have one.
create table public.approved_company_owners (
  -- A lower-case email address, or * to let anyone start a company.
  email text primary key check (email = '*' or (email = lower(trim(email)) and email like '%_@_%')),
  created_at timestamptz not null default now()
);
alter table public.approved_company_owners enable row level security;
-- Only changed in the Supabase dashboard. No login can read or edit the list.
revoke all on public.approved_company_owners from public, anon, authenticated;

create function public.can_create_organisation()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.approved_company_owners a on a.email in ('*', lower(u.email))
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.can_create_organisation() from public, anon;
grant execute on function public.can_create_organisation() to authenticated;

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
  if not public.can_create_organisation() then
    raise exception 'This email is not approved to create a company' using errcode = '42501';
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
