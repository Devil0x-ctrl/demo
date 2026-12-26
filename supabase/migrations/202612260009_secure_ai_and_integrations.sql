-- The company's own AI key, AI rules for each role, an activity log, and integrations.
-- Keys are encrypted by the app before they arrive. The database never holds the key that unlocks them.

create or replace function public.can_manage_ai(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role(target_org, array['owner','admin','it']::public.org_role[]);
$$;
create or replace function public.is_org_admin(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role(target_org, array['owner','admin']::public.org_role[]);
$$;
create or replace function public.is_legal(target_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role(target_org, array['legal']::public.org_role[]);
$$;
create or replace function public.my_org_role(target_org uuid)
returns public.org_role language sql stable security definer set search_path = '' as $$
  select m.role from public.organisation_memberships m
  where m.organisation_id = target_org and m.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 1. The legal team: contracts, licences and insurance. No pay, no staff records.
-- ---------------------------------------------------------------------------
create policy "Legal can manage contracts" on public.finance_records
  for all to authenticated
  using (module = 'contracts' and public.is_legal(organisation_id))
  with check (module = 'contracts' and public.is_legal(organisation_id));
create policy "Legal can manage licences and insurance" on public.company_records
  for all to authenticated
  using (public.is_legal(organisation_id)) with check (public.is_legal(organisation_id));

-- ---------------------------------------------------------------------------
-- 2. The company's AI connection
-- ---------------------------------------------------------------------------
create table public.ai_connections (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'openai', 'google', 'mistral', 'xai', 'groq', 'openrouter')),
  model text not null check (model ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{1,119}$'),
  key_hint text not null check (length(key_hint) <= 8),
  status text not null check (status in ('waiting', 'active')),
  added_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organisation_id, status)
);
create table public.ai_connection_secrets (
  connection_id uuid primary key references public.ai_connections(id) on delete cascade,
  ciphertext text not null check (length(ciphertext) between 20 and 4000)
);
alter table public.ai_connections enable row level security;
alter table public.ai_connection_secrets enable row level security;
create policy "People who run AI can see the connection" on public.ai_connections
  for select to authenticated using (public.can_manage_ai(organisation_id));
create policy "People who run AI can remove the connection" on public.ai_connections
  for delete to authenticated using (public.can_manage_ai(organisation_id));

-- An owner's key goes live at once. A key from IT waits for an owner or administrator, because whoever owns
-- the AI account could otherwise read every question the company asks.
create or replace function public.save_ai_connection(
  target_org uuid, new_provider text, new_model text, new_hint text, new_ciphertext text
)
returns public.ai_connections language plpgsql security definer set search_path = '' as $$
declare
  saved public.ai_connections;
  new_status text := case when public.is_org_admin(target_org) then 'active' else 'waiting' end;
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.ai_connections c
  where c.organisation_id = target_org and (c.status = 'waiting' or c.status = new_status);
  insert into public.ai_connections (organisation_id, provider, model, key_hint, status, added_by, approved_by)
  values (target_org, new_provider, new_model, new_hint, new_status, auth.uid(),
    case when new_status = 'active' then auth.uid() end)
  returning * into saved;
  insert into public.ai_connection_secrets (connection_id, ciphertext) values (saved.id, new_ciphertext);
  return saved;
end;
$$;

create or replace function public.approve_ai_connection(target_connection uuid)
returns public.ai_connections language plpgsql security definer set search_path = '' as $$
declare
  connection public.ai_connections;
begin
  select * into connection from public.ai_connections where id = target_connection for update;
  if not found or not public.is_org_admin(connection.organisation_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if connection.status <> 'waiting' then
    raise exception 'This key is already in use' using errcode = '22023';
  end if;
  delete from public.ai_connections c
  where c.organisation_id = connection.organisation_id and c.status = 'active';
  update public.ai_connections set status = 'active', approved_by = auth.uid()
  where id = connection.id returning * into connection;
  return connection;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. AI rules for each role. They can only take access away: the app holds the most each role can ever have.
-- ---------------------------------------------------------------------------
create table public.ai_role_rules (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  role public.org_role not null check (role <> 'owner'),
  enabled boolean not null default true,
  topics text[] not null default '{}' check (
    topics <@ array['people', 'time', 'pay', 'hiring', 'legal', 'work', 'spending']
  ),
  daily_limit integer not null default 50 check (daily_limit between 1 and 200),
  unique (organisation_id, role)
);
alter table public.ai_role_rules enable row level security;
create policy "People who run AI can read its rules" on public.ai_role_rules
  for select to authenticated using (public.can_manage_ai(organisation_id));
create policy "Owners and administrators set AI rules" on public.ai_role_rules
  for all to authenticated
  using (public.is_org_admin(organisation_id)) with check (public.is_org_admin(organisation_id));

-- ---------------------------------------------------------------------------
-- 4. AI activity: who used it, when, and what was stopped. Never what they asked.
-- ---------------------------------------------------------------------------
create table public.ai_activity (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null,
  helper text not null check (helper ~ '^[a-z-]{2,40}$'),
  outcome text not null default 'started' check (outcome in ('started', 'answered', 'blocked', 'failed')),
  reason text check (length(reason) <= 60),
  hidden_count integer not null default 0 check (hidden_count between 0 and 10000),
  created_at timestamptz not null default now()
);
create index ai_activity_org_idx on public.ai_activity (organisation_id, created_at desc);
create index ai_activity_user_idx on public.ai_activity (user_id, created_at desc);
alter table public.ai_activity enable row level security;

create or replace function public.begin_ai_request(target_org uuid, target_helper text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  my_role public.org_role := public.my_org_role(target_org);
  rule public.ai_role_rules;
  connection record;
  used integer;
  stop_reason text;
  activity uuid;
begin
  if my_role is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  -- One request at a time for each person, so the limit cannot be beaten by sending many at once.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select * into rule from public.ai_role_rules r where r.organisation_id = target_org and r.role = my_role;
  select count(*) into used from public.ai_activity a
  where a.user_id = auth.uid() and a.organisation_id = target_org
    and a.created_at > now() - interval '24 hours' and a.outcome <> 'blocked';
  if rule.id is not null and not rule.enabled then
    stop_reason := 'role_off';
  elsif used >= coalesce(rule.daily_limit, 50) then
    stop_reason := 'daily_limit';
  elsif not public.use_ai_request(target_org) then
    stop_reason := 'company_limit';
  end if;
  insert into public.ai_activity (organisation_id, user_id, role, helper, outcome, reason)
  values (target_org, auth.uid(), my_role, target_helper,
    case when stop_reason is null then 'started' else 'blocked' end, stop_reason)
  returning id into activity;
  if stop_reason is not null then
    return jsonb_build_object('allowed', false, 'reason', stop_reason);
  end if;
  select c.provider, c.model, s.ciphertext into connection
  from public.ai_connections c join public.ai_connection_secrets s on s.connection_id = c.id
  where c.organisation_id = target_org and c.status = 'active';
  return jsonb_build_object(
    'allowed', true, 'activity', activity,
    'topics', case when rule.id is null then null else to_jsonb(rule.topics) end,
    'connection', case when connection.provider is null then null else jsonb_build_object(
      'provider', connection.provider, 'model', connection.model, 'ciphertext', connection.ciphertext) end
  );
end;
$$;

create or replace function public.finish_ai_request(
  target_activity uuid, new_outcome text, new_reason text, hidden integer
)
returns void language sql security definer set search_path = '' as $$
  update public.ai_activity set outcome = new_outcome, reason = left(new_reason, 60),
    hidden_count = least(greatest(coalesce(hidden, 0), 0), 10000)
  where id = target_activity and user_id = (select auth.uid()) and outcome = 'started'
    and new_outcome in ('answered', 'blocked', 'failed');
$$;

create or replace function public.list_ai_activity(target_org uuid)
returns table (id uuid, person text, role public.org_role, helper text, outcome text, reason text, hidden_count integer, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select a.id, coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), u.email::text), a.role, a.helper,
      a.outcome, a.reason, a.hidden_count, a.created_at
    from public.ai_activity a join auth.users u on u.id = a.user_id
    where a.organisation_id = target_org
    order by a.created_at desc limit 200;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Integrations
-- ---------------------------------------------------------------------------
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  kind text not null check (kind in ('slack', 'teams', 'companies_house', 'bank_holidays', 'downloads')),
  settings jsonb not null default '{}'::jsonb check (public.valid_record_data(settings)),
  created_at timestamptz not null default now(),
  unique (organisation_id, kind)
);
create table public.integration_secrets (
  integration_id uuid primary key references public.integrations(id) on delete cascade,
  ciphertext text not null check (length(ciphertext) between 20 and 4000)
);
alter table public.integrations enable row level security;
alter table public.integration_secrets enable row level security;
create policy "Members can see which integrations are on" on public.integrations
  for select to authenticated using (public.is_org_member(organisation_id));
-- Who may download files is a data protection rule, so IT cannot loosen it alone.
create policy "People who run integrations can add them" on public.integrations
  for insert to authenticated
  with check (public.can_manage_ai(organisation_id) and (kind <> 'downloads' or public.is_org_admin(organisation_id)));
create policy "People who run integrations can change them" on public.integrations
  for update to authenticated
  using (public.can_manage_ai(organisation_id) and (kind <> 'downloads' or public.is_org_admin(organisation_id)))
  with check (public.can_manage_ai(organisation_id) and (kind <> 'downloads' or public.is_org_admin(organisation_id)));
create policy "People who run integrations can remove them" on public.integrations
  for delete to authenticated
  using (public.can_manage_ai(organisation_id) and (kind <> 'downloads' or public.is_org_admin(organisation_id)));

create or replace function public.save_integration_secret(target_org uuid, target_kind text, new_ciphertext text)
returns public.integrations language plpgsql security definer set search_path = '' as $$
declare
  saved public.integrations;
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if target_kind is null or target_kind not in ('slack', 'teams', 'companies_house') then
    raise exception 'This service does not use a key' using errcode = '22023';
  end if;
  insert into public.integrations (organisation_id, kind) values (target_org, target_kind)
  on conflict (organisation_id, kind) do update set kind = excluded.kind
  returning * into saved;
  insert into public.integration_secrets (integration_id, ciphertext) values (saved.id, new_ciphertext)
  on conflict (integration_id) do update set ciphertext = excluded.ciphertext;
  return saved;
end;
$$;

create or replace function public.get_company_lookup_secret(target_org uuid)
returns text language sql stable security definer set search_path = '' as $$
  select s.ciphertext from public.integrations i join public.integration_secrets s on s.integration_id = i.id
  where i.organisation_id = target_org and i.kind = 'companies_house'
    and (public.can_manage_work(target_org) or public.can_manage_finance(target_org) or public.can_manage_ai(target_org));
$$;

-- Each record can send one alert, and only the person it belongs to or their manager can trigger it.
create table public.sent_alerts (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  record_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organisation_id, record_id)
);
alter table public.sent_alerts enable row level security;

create or replace function public.claim_alert(target_org uuid, alert text, target_record uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  who uuid;
begin
  if not public.is_org_member(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if alert = 'leave' then
    select l.employee_id into who from public.leave_requests l
    where l.id = target_record and l.organisation_id = target_org and l.status = 'pending';
  elsif alert = 'expense' then
    select e.employee_id into who from public.expenses e
    where e.id = target_record and e.organisation_id = target_org and e.status = 'submitted';
  elsif alert in ('help_case', 'shift_offer') then
    select p.employee_id into who from public.people_records p
    where p.id = target_record and p.organisation_id = target_org
      and (p.module, p.status) in (('help_cases', 'new'), ('shift_offers', 'offered'))
      and p.module = case alert when 'help_case' then 'help_cases' else 'shift_offers' end;
  end if;
  if who is null or not (public.is_own_employee(target_org, who) or public.can_review_employee(target_org, who)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.sent_alerts (organisation_id, record_id) values (target_org, target_record) on conflict do nothing;
  if not found then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind', i.kind, 'ciphertext', s.ciphertext))
    from public.integrations i join public.integration_secrets s on s.integration_id = i.id
    where i.organisation_id = target_org and i.kind in ('slack', 'teams')
      and coalesce(i.settings ->> alert, 'yes') = 'yes'
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Calendar feeds. Only a fingerprint of the private link is kept, and it stops working when access ends.
-- ---------------------------------------------------------------------------
create table public.calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mine', 'team_leave')),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id, kind)
);
alter table public.calendar_feeds enable row level security;
create policy "People can see their own calendar feeds" on public.calendar_feeds
  for select to authenticated using (user_id = (select auth.uid()));
create policy "People can switch off their own calendar feeds" on public.calendar_feeds
  for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.create_calendar_feed(target_org uuid, feed_kind text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_org_member(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if feed_kind = 'team_leave'
    and not public.has_org_role(target_org, array['owner','admin','hr_manager','manager']::public.org_role[]) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.calendar_feeds (organisation_id, user_id, kind, token_hash)
  values (target_org, auth.uid(), feed_kind, encode(sha256(token::bytea), 'hex'))
  on conflict (organisation_id, user_id, kind) do update set token_hash = excluded.token_hash, created_at = now();
  return token;
end;
$$;

create or replace function public.get_calendar_feed(token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  feed public.calendar_feeds;
  my_role public.org_role;
  me uuid;
begin
  if token is null or token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into feed from public.calendar_feeds f where f.token_hash = encode(sha256(token::bytea), 'hex');
  if not found then
    return null;
  end if;
  select m.role into my_role from public.organisation_memberships m
  where m.organisation_id = feed.organisation_id and m.user_id = feed.user_id;
  if my_role is null then
    return null;
  end if;
  select e.id into me from public.employees e
  where e.organisation_id = feed.organisation_id and e.linked_user_id = feed.user_id;
  if feed.kind = 'mine' then
    return jsonb_build_object('name', 'My work', 'events',
      coalesce((
        select jsonb_agg(jsonb_build_object('id', s.id, 'title', 'Work' || coalesce(': ' || s.location, ''),
          'starts', s.starts_at, 'ends', s.ends_at, 'all_day', false))
        from public.shifts s where s.organisation_id = feed.organisation_id and s.employee_id = me
          and s.status = 'published' and s.starts_at between now() - interval '30 days' and now() + interval '180 days'
      ), '[]'::jsonb) || coalesce((
        select jsonb_agg(jsonb_build_object('id', l.id, 'title', 'Leave', 'starts', l.starts_on, 'ends', l.ends_on, 'all_day', true))
        from public.leave_requests l where l.organisation_id = feed.organisation_id and l.employee_id = me
          and l.status = 'approved' and l.ends_on > current_date - 30 and l.starts_on < current_date + 365
      ), '[]'::jsonb));
  end if;
  if my_role not in ('owner', 'admin', 'hr_manager', 'manager') then
    return null;
  end if;
  return jsonb_build_object('name', 'Team leave', 'events', coalesce((
    select jsonb_agg(jsonb_build_object('id', l.id, 'title', e.first_name || ' ' || e.last_name || ' is off',
      'starts', l.starts_on, 'ends', l.ends_on, 'all_day', true))
    from public.leave_requests l join public.employees e on e.id = l.employee_id and e.organisation_id = l.organisation_id
    where l.organisation_id = feed.organisation_id and l.status = 'approved'
      and l.ends_on > current_date - 30 and l.starts_on < current_date + 365
      and (my_role <> 'manager' or e.manager_employee_id = me)
  ), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. A record of every file someone downloads
-- ---------------------------------------------------------------------------
create or replace function public.log_download(target_org uuid, file_name text, row_count integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_org_member(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.data_downloads (organisation_id, user_id, file_name, row_count)
  values (target_org, auth.uid(), left(file_name, 120), greatest(0, least(coalesce(row_count, 0), 1000000)));
end;
$$;
create table public.data_downloads (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  row_count integer not null,
  created_at timestamptz not null default now()
);
create index data_downloads_org_idx on public.data_downloads (organisation_id, created_at desc);
alter table public.data_downloads enable row level security;
create or replace function public.list_downloads(target_org uuid)
returns table (id uuid, person text, file_name text, row_count integer, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select d.id, coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), u.email::text), d.file_name, d.row_count, d.created_at
    from public.data_downloads d join auth.users u on u.id = d.user_id
    where d.organisation_id = target_org order by d.created_at desc limit 200;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. API access. Secrets, activity, alerts and downloads are only reached through the functions above.
-- ---------------------------------------------------------------------------
revoke all on public.ai_connections, public.ai_connection_secrets, public.ai_role_rules, public.ai_activity,
  public.integrations, public.integration_secrets, public.sent_alerts, public.calendar_feeds, public.data_downloads
  from anon, authenticated;
grant select, delete on public.ai_connections to authenticated;
grant select, delete on public.ai_role_rules to authenticated;
grant insert (organisation_id, role, enabled, topics, daily_limit) on public.ai_role_rules to authenticated;
grant update (enabled, topics, daily_limit) on public.ai_role_rules to authenticated;
grant select, delete on public.integrations to authenticated;
grant insert (organisation_id, kind, settings) on public.integrations to authenticated;
grant update (settings) on public.integrations to authenticated;
grant select (id, organisation_id, user_id, kind, created_at), delete on public.calendar_feeds to authenticated;

do $$
declare
  signature text;
begin
  foreach signature in array array[
    'can_manage_ai(uuid)', 'is_org_admin(uuid)', 'is_legal(uuid)', 'my_org_role(uuid)',
    'save_ai_connection(uuid, text, text, text, text)', 'approve_ai_connection(uuid)',
    'begin_ai_request(uuid, text)', 'finish_ai_request(uuid, text, text, integer)', 'list_ai_activity(uuid)',
    'save_integration_secret(uuid, text, text)', 'get_company_lookup_secret(uuid)', 'claim_alert(uuid, text, uuid)',
    'create_calendar_feed(uuid, text)', 'log_download(uuid, text, integer)', 'list_downloads(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', signature);
    execute format('grant execute on function public.%s to authenticated', signature);
  end loop;
end;
$$;
revoke all on function public.get_calendar_feed(text) from public;
grant execute on function public.get_calendar_feed(text) to anon, authenticated;
-- The old counter is now only used inside begin_ai_request.
revoke execute on function public.use_ai_request(uuid) from authenticated;

create trigger ai_connections_audit after insert or update or delete on public.ai_connections
  for each row execute function public.write_audit_event();
create trigger ai_role_rules_audit after insert or update or delete on public.ai_role_rules
  for each row execute function public.write_audit_event();
create trigger integrations_audit after insert or update or delete on public.integrations
  for each row execute function public.write_audit_event();
