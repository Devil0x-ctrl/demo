-- AI agents: what each one may do, what it has done, and the only way it can send an email.
-- An agent never chooses who to write to. The address always comes from the record itself.

-- ---------------------------------------------------------------------------
-- 1. Who may use each agent. The same people who manage those records.
-- ---------------------------------------------------------------------------
create or replace function public.can_use_agent(target_org uuid, target_agent text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(case target_agent
    when 'invoices' then public.can_manage_finance(target_org)
    when 'proposals' then public.can_manage_work(target_org)
    when 'rent' then public.can_manage_work(target_org)
    when 'people' then public.has_org_role(target_org, array['owner','admin','hr_manager']::public.org_role[])
  end, false);
$$;

-- ---------------------------------------------------------------------------
-- 2. The company's choices for each agent
-- ---------------------------------------------------------------------------
create table public.agent_rules (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  agent text not null check (agent in ('invoices', 'proposals', 'rent', 'people')),
  enabled boolean not null default true,
  -- "auto" sends the standard words by itself. Only invoices and quotes, because their amounts are checked here.
  mode text not null default 'ask' check (mode = 'ask' or (mode = 'auto' and agent in ('invoices', 'proposals'))),
  first_days integer not null check (first_days between 1 and 90),
  repeat_days integer not null default 7 check (repeat_days between 3 and 60),
  created_at timestamptz not null default now(),
  unique (organisation_id, agent)
);
alter table public.agent_rules enable row level security;
create policy "Members can see how agents are set up" on public.agent_rules
  for select to authenticated using (public.is_org_member(organisation_id));
create policy "Owners and administrators set up agents" on public.agent_rules
  for all to authenticated
  using (public.is_org_admin(organisation_id)) with check (public.is_org_admin(organisation_id));
revoke all on public.agent_rules from anon, authenticated;
grant select, insert, update, delete on public.agent_rules to authenticated;

-- ---------------------------------------------------------------------------
-- 3. What was done, so nobody is reminded twice
-- ---------------------------------------------------------------------------
create table public.agent_actions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  agent text not null check (agent in ('invoices', 'proposals', 'rent', 'people')),
  record_id uuid not null,
  outcome text not null check (outcome in ('sent', 'opened', 'later')),
  is_auto boolean not null default false,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index agent_actions_record_idx on public.agent_actions (organisation_id, record_id, created_at desc);
alter table public.agent_actions enable row level security;
create policy "People who use an agent can see its history" on public.agent_actions
  for select to authenticated using (public.can_use_agent(organisation_id, agent));
create policy "People who use an agent can note what they did" on public.agent_actions
  for insert to authenticated
  with check (
    public.can_use_agent(organisation_id, agent) and outcome in ('opened', 'later') and not is_auto
    and user_id = (select auth.uid())
  );
revoke all on public.agent_actions from anon, authenticated;
grant select on public.agent_actions to authenticated;
grant insert (organisation_id, agent, record_id, outcome) on public.agent_actions to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Permission to send one email. Everything about who it goes to comes from here.
-- ---------------------------------------------------------------------------
create or replace function public.claim_agent_email(target_agent text, target_record uuid, automatic boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  answer jsonb;
  address text;
  due date;
  invoice public.invoices;
  proposal public.proposals;
  tenancy public.industry_records;
  person public.employees;
  profile public.billing_profiles;
  rule public.agent_rules;
  gap interval := interval '20 hours';
  daily_limit integer;
  used integer;
  action uuid;
begin
  if target_agent = 'invoices' then
    select * into invoice from public.invoices where id = target_record for update;
    org := invoice.organisation_id;
  elsif target_agent = 'proposals' then
    select * into proposal from public.proposals where id = target_record for update;
    org := proposal.organisation_id;
  elsif target_agent = 'rent' then
    select * into tenancy from public.industry_records where id = target_record and module = 'tenancies' for update;
    org := tenancy.organisation_id;
  elsif target_agent = 'people' then
    select * into person from public.employees where id = target_record for update;
    org := person.organisation_id;
  end if;
  if org is null or not public.can_use_agent(org, target_agent) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into rule from public.agent_rules r where r.organisation_id = org and r.agent = target_agent;
  if rule.id is not null and not rule.enabled then
    raise exception 'This agent is switched off' using errcode = '22023';
  end if;
  if automatic and (rule.id is null or rule.mode <> 'auto') then
    raise exception 'This agent has to ask first' using errcode = '22023';
  end if;

  if target_agent = 'invoices' then
    if invoice.status <> 'issued' or invoice.total <= invoice.amount_paid then
      raise exception 'This invoice is not waiting to be paid' using errcode = '22023';
    end if;
    if automatic and invoice.due_date + rule.first_days > current_date then
      raise exception 'It is too soon for this reminder' using errcode = '22023';
    end if;
    address := invoice.buyer ->> 'email';
    due := invoice.due_date;
    answer := jsonb_build_object('name', coalesce(invoice.buyer ->> 'contact_name', invoice.buyer ->> 'name'),
      'business', invoice.seller ->> 'business_name', 'reply_to', invoice.seller ->> 'email',
      'number', invoice.number, 'amount', invoice.total - invoice.amount_paid, 'path', 'i', 'token', invoice.public_token);
  elsif target_agent = 'proposals' then
    if proposal.status <> 'sent' or proposal.valid_until < current_date then
      raise exception 'This proposal is not waiting for an answer' using errcode = '22023';
    end if;
    if automatic and (proposal.sent_at is null or proposal.sent_at::date + rule.first_days > current_date) then
      raise exception 'It is too soon for this reminder' using errcode = '22023';
    end if;
    address := proposal.buyer ->> 'email';
    due := proposal.valid_until;
    answer := jsonb_build_object('name', coalesce(proposal.buyer ->> 'contact_name', proposal.buyer ->> 'name'),
      'business', proposal.seller ->> 'business_name', 'reply_to', proposal.seller ->> 'email',
      'number', proposal.number, 'amount', proposal.total, 'path', 'p', 'token', proposal.public_token);
  else
    select * into profile from public.billing_profiles b where b.organisation_id = org;
    if profile.id is null then
      raise exception 'Add your company details on the Invoices page first' using errcode = '22023';
    end if;
    if target_agent = 'rent' then
      if tenancy.status = 'ended' then
        raise exception 'This tenancy has ended' using errcode = '22023';
      end if;
      address := tenancy.data ->> 'email';
      answer := jsonb_build_object('name', tenancy.title);
    else
      address := person.work_email;
      answer := jsonb_build_object('name', person.first_name);
    end if;
    answer := answer || jsonb_build_object('business', profile.business_name, 'reply_to', profile.email);
  end if;
  if address is null or address !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'There is no email address on this record' using errcode = '22023';
  end if;

  -- An automatic reminder also respects "Not now" and anything a person sent themselves.
  if automatic then gap := make_interval(days => rule.repeat_days); end if;
  if exists (
    select 1 from public.agent_actions a
    where a.organisation_id = org and a.record_id = target_record and a.agent = target_agent
      and a.created_at > now() - gap and (automatic or a.outcome = 'sent')
  ) then
    raise exception 'A reminder about this went out recently' using errcode = '22023';
  end if;

  -- Shares one daily limit with invoices and proposals.
  select case when o.created_at < now() - interval '7 days' then 50 else 10 end into daily_limit
  from public.organisations o where o.id = org;
  insert into public.invoice_email_usage as usage (organisation_id, used_on, sent) values (org, current_date, 1)
  on conflict (organisation_id, used_on)
    do update set sent = usage.sent + 1 where usage.sent < daily_limit
  returning sent into used;
  if used is null then
    raise exception 'Your company has reached today''s email limit' using errcode = '54000';
  end if;

  insert into public.agent_actions (organisation_id, agent, record_id, outcome, is_auto)
  values (org, target_agent, target_record, 'sent', automatic) returning id into action;
  return answer || jsonb_build_object('action', action, 'organisation', org, 'to', address, 'due', due);
end;
$$;

-- The email company said no, so it was not sent and can be tried again.
create or replace function public.release_agent_email(target_action uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.agent_actions
  where id = target_action and user_id = (select auth.uid()) and outcome = 'sent' and created_at > now() - interval '2 minutes';
$$;

-- ---------------------------------------------------------------------------
-- 5. The company's own email account
-- ---------------------------------------------------------------------------
alter table public.integrations drop constraint integrations_kind_check;
alter table public.integrations add constraint integrations_kind_check
  check (kind in ('slack', 'teams', 'companies_house', 'bank_holidays', 'downloads', 'donorbox', 'stripe', 'resend'));

create or replace function public.save_integration_secret(target_org uuid, target_kind text, new_ciphertext text)
returns public.integrations language plpgsql security definer set search_path = '' as $$
declare
  saved public.integrations;
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if target_kind is null or target_kind not in ('slack', 'teams', 'companies_house', 'donorbox', 'stripe', 'resend') then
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

-- The locked key, for the server to send with. Only people who may send the company's emails can start that.
create or replace function public.get_email_account(target_org uuid)
returns text language sql stable security definer set search_path = '' as $$
  select s.ciphertext from public.integrations i join public.integration_secrets s on s.integration_id = i.id
  where i.organisation_id = target_org and i.kind = 'resend'
    and (public.can_manage_work(target_org) or public.can_manage_finance(target_org));
$$;

do $$
declare
  signature text;
begin
  foreach signature in array array[
    'can_use_agent(uuid, text)', 'claim_agent_email(text, uuid, boolean)', 'release_agent_email(uuid)',
    'get_email_account(uuid)', 'save_integration_secret(uuid, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', signature);
    execute format('grant execute on function public.%s to authenticated', signature);
  end loop;
end;
$$;

create trigger agent_rules_audit after insert or update or delete on public.agent_rules
  for each row execute function public.write_audit_event();
