-- Skills cards on staff records, each company's plan and AI allowance, and messages from the contact page.

-- ---------------------------------------------------------------------------
-- 1. Skills cards, such as CSCS
-- ---------------------------------------------------------------------------
alter table public.employees add column if not exists card_needed text;
alter table public.employees add column if not exists card_expires date;
alter table public.employees drop constraint if exists employees_card_needed_check;
alter table public.employees add constraint employees_card_needed_check check (card_needed in ('yes', 'no'));

-- ---------------------------------------------------------------------------
-- 2. Plans. Only changed in the Supabase dashboard, so nobody can mark their own company as paid.
-- ---------------------------------------------------------------------------
create table if not exists public.organisation_plans (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'active', 'ended')),
  paid_until date,
  -- Longer answers a month from the built-in AI. A company's own AI account is not counted.
  ai_monthly_limit integer not null default 300 check (ai_monthly_limit between 0 and 100000),
  updated_at timestamptz not null default now()
);
alter table public.organisation_plans enable row level security;
revoke all on public.organisation_plans from public, anon, authenticated;

alter table public.ai_activity add column if not exists built_in boolean not null default true;

-- Used by the two functions below. Not callable from a browser.
create or replace function public.ai_allowance(target_org uuid)
returns table (used integer, allowed integer) language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::integer from public.ai_activity a
      where a.organisation_id = target_org and a.built_in and a.outcome in ('started', 'answered')
        and a.created_at >= (date_trunc('month', now() at time zone 'Europe/London') at time zone 'Europe/London')),
    coalesce((select p.ai_monthly_limit from public.organisation_plans p where p.organisation_id = target_org), 300);
$$;
revoke all on function public.ai_allowance(uuid) from public, anon, authenticated;

create or replace function public.my_plan(target_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  plan public.organisation_plans;
  allowance record;
  started date;
begin
  if not public.is_org_admin(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into plan from public.organisation_plans p where p.organisation_id = target_org;
  select (o.created_at at time zone 'Europe/London')::date into started from public.organisations o where o.id = target_org;
  select * into allowance from public.ai_allowance(target_org);
  return jsonb_build_object(
    'status', coalesce(plan.status, 'trial'), 'paid_until', plan.paid_until, 'started_on', started,
    'ai_used', allowance.used, 'ai_limit', allowance.allowed,
    'own_ai', exists (select 1 from public.ai_connections c where c.organisation_id = target_org and c.status = 'active')
  );
end;
$$;
revoke all on function public.my_plan(uuid) from public, anon;
grant execute on function public.my_plan(uuid) to authenticated;

-- The same as before, with a monthly allowance for companies that use the built-in AI.
create or replace function public.begin_ai_request(target_org uuid, target_helper text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  my_role public.org_role := public.my_org_role(target_org);
  rule public.ai_role_rules;
  connection record;
  allowance record;
  used integer;
  stop_reason text;
  activity uuid;
begin
  if my_role is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  -- One request at a time for each person, then each company, so no limit can be beaten by sending many at once.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(target_org::text, 1));
  select * into rule from public.ai_role_rules r where r.organisation_id = target_org and r.role = my_role;
  select c.provider, c.model, s.ciphertext into connection
  from public.ai_connections c join public.ai_connection_secrets s on s.connection_id = c.id
  where c.organisation_id = target_org and c.status = 'active';
  select count(*) into used from public.ai_activity a
  where a.user_id = auth.uid() and a.organisation_id = target_org
    and a.created_at > now() - interval '24 hours' and a.outcome <> 'blocked';
  select * into allowance from public.ai_allowance(target_org);
  if rule.id is not null and not rule.enabled then
    stop_reason := 'role_off';
  elsif used >= coalesce(rule.daily_limit, 50) then
    stop_reason := 'daily_limit';
  elsif connection.provider is null and allowance.used >= allowance.allowed then
    stop_reason := 'monthly_limit';
  elsif not public.use_ai_request(target_org) then
    stop_reason := 'company_limit';
  end if;
  insert into public.ai_activity (organisation_id, user_id, role, helper, outcome, reason, built_in)
  values (target_org, auth.uid(), my_role, target_helper,
    case when stop_reason is null then 'started' else 'blocked' end, stop_reason, connection.provider is null)
  returning id into activity;
  if stop_reason is not null then
    return jsonb_build_object('allowed', false, 'reason', stop_reason);
  end if;
  return jsonb_build_object(
    'allowed', true, 'activity', activity,
    'topics', case when rule.id is null then null else to_jsonb(rule.topics) end,
    'connection', case when connection.provider is null then null else jsonb_build_object(
      'provider', connection.provider, 'model', connection.model, 'ciphertext', connection.ciphertext) end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Messages from the contact page. Read them in the Supabase dashboard: no login can open them.
-- ---------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('question', 'problem', 'billing', 'privacy', 'security')),
  name text not null check (length(trim(name)) between 1 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  company text check (length(company) <= 160),
  message text not null check (length(trim(message)) between 10 and 4000),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_recent_idx on public.contact_messages (created_at desc);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;

create or replace function public.send_contact_message(topic text, name text, email text, company text, message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  address text := lower(trim(send_contact_message.email));
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('contact', 2));
  if (select count(*) from public.contact_messages m
      where m.email = address and m.created_at > now() - interval '1 day') >= 5
    or (select count(*) from public.contact_messages m where m.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many messages. Try again later' using errcode = '54000';
  end if;
  insert into public.contact_messages (topic, name, email, company, message)
  values (send_contact_message.topic, trim(send_contact_message.name), address,
    nullif(trim(send_contact_message.company), ''), trim(send_contact_message.message))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.send_contact_message(text, text, text, text, text) from public;
grant execute on function public.send_contact_message(text, text, text, text, text) to anon, authenticated;

create or replace function public.database_version()
returns integer language sql immutable set search_path = '' as 'select 18';
revoke all on function public.database_version() from public;
grant execute on function public.database_version() to anon, authenticated;
