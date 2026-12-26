-- Industry workspaces (properties, projects, donations and so on) and customer proposals.

create or replace function public.can_manage_work(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org, array['owner','admin','hr_manager','manager']::public.org_role[]);
$$;
revoke all on function public.can_manage_work(uuid) from public, anon;
grant execute on function public.can_manage_work(uuid) to authenticated;

-- People who run the work need customers too. Only finance roles can delete them.
create policy "Work roles can read customers" on public.customers
  for select to authenticated using (public.can_manage_work(organisation_id));
create policy "Work roles can add customers" on public.customers
  for insert to authenticated with check (public.can_manage_work(organisation_id));
create policy "Work roles can edit customers" on public.customers
  for update to authenticated
  using (public.can_manage_work(organisation_id)) with check (public.can_manage_work(organisation_id));

-- ---------------------------------------------------------------------------
-- 1. Industry records. One table, with the fields for each kind defined in the app.
-- ---------------------------------------------------------------------------
create or replace function public.valid_record_data(data jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(data) is distinct from 'object' then
    return false;
  end if;
  return (select count(*) from jsonb_object_keys(data)) <= 60
    and not exists (
      select 1 from jsonb_each(data) f
      where f.key !~ '^[a-z][a-z0-9_]{0,59}$'
        or jsonb_typeof(f.value) not in ('string', 'number', 'null')
        or length(f.value #>> '{}') > 4000
    );
end;
$$;

create table public.industry_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  module text not null check (module ~ '^[a-z][a-z_]{1,39}$'),
  title text not null check (length(trim(title)) between 1 and 200),
  status text not null check (status ~ '^[a-z][a-z_]{1,39}$'),
  customer_id uuid,
  parent_id uuid,
  data jsonb not null default '{}'::jsonb check (public.valid_record_data(data)),
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id),
  unique (organisation_id, id),
  foreign key (organisation_id, customer_id) references public.customers(organisation_id, id),
  foreign key (organisation_id, parent_id) references public.industry_records(organisation_id, id)
);
create index industry_records_org_module_idx on public.industry_records (organisation_id, module, status);
alter table public.industry_records enable row level security;
create policy "Work and payroll roles can read industry records" on public.industry_records
  for select to authenticated
  using (
    public.can_manage_work(organisation_id)
    or public.has_org_role(organisation_id, array['payroll']::public.org_role[])
  );
create policy "Work roles can manage industry records" on public.industry_records
  for all to authenticated
  using (public.can_manage_work(organisation_id)) with check (public.can_manage_work(organisation_id));

-- ---------------------------------------------------------------------------
-- 2. Proposals
-- ---------------------------------------------------------------------------
alter table public.billing_profiles
  add column next_proposal_number integer not null default 1 check (next_proposal_number between 1 and 99999999);

create or replace function public.valid_text_list(items jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(items) is distinct from 'array' then
    return false;
  end if;
  return jsonb_array_length(items) <= 40
    and not exists (
      select 1 from jsonb_array_elements(items) i
      where jsonb_typeof(i.value) <> 'string' or length(trim(i.value #>> '{}')) not between 1 and 300
    );
end;
$$;

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  customer_id uuid not null,
  record_id uuid,
  number text,
  template text not null check (template ~ '^[a-z][a-z_]{1,39}$'),
  title text not null check (length(trim(title)) between 2 and 160),
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'withdrawn')),
  valid_until date not null,
  introduction text not null default '' check (length(introduction) <= 3000),
  scope jsonb not null default '[]'::jsonb check (public.valid_text_list(scope)),
  exclusions jsonb not null default '[]'::jsonb check (public.valid_text_list(exclusions)),
  terms text not null default '' check (length(terms) <= 3000),
  vat_treatment text not null default 'none' check (vat_treatment in ('none', 'standard', 'reverse_charge')),
  lines jsonb not null check (public.valid_invoice_lines(lines)),
  net numeric(14,2) not null default 0,
  vat numeric(14,2) not null default 0,
  reverse_charge_vat numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  invoiced_percent integer not null default 0 check (invoiced_percent between 0 and 100),
  seller jsonb,
  buyer jsonb,
  public_token text unique,
  sent_at timestamptz,
  last_sent_at timestamptz,
  responded_at timestamptz,
  responded_by text check (length(responded_by) <= 120),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (status = 'draft' or (number is not null and seller is not null and buyer is not null and public_token is not null)),
  unique (organisation_id, number),
  foreign key (organisation_id, customer_id) references public.customers(organisation_id, id),
  foreign key (organisation_id, record_id) references public.industry_records(organisation_id, id)
    on delete set null (record_id)
);
create index proposals_org_status_idx on public.proposals (organisation_id, status);
alter table public.proposals enable row level security;
create policy "Work and finance roles can read proposals" on public.proposals
  for select to authenticated
  using (public.can_manage_work(organisation_id) or public.can_manage_finance(organisation_id));
create policy "Work roles can create draft proposals" on public.proposals
  for insert to authenticated with check (public.can_manage_work(organisation_id) and status = 'draft');
create policy "Work roles can edit draft proposals" on public.proposals
  for update to authenticated
  using (public.can_manage_work(organisation_id) and status = 'draft')
  with check (public.can_manage_work(organisation_id) and status = 'draft');
create policy "Work roles can delete draft proposals" on public.proposals
  for delete to authenticated using (public.can_manage_work(organisation_id) and status = 'draft');

create or replace function public.set_proposal_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  calculated_vat numeric;
begin
  if tg_op = 'UPDATE' and old.status <> 'draft' then
    return new;
  end if;
  if not public.valid_invoice_lines(new.lines) then
    raise exception 'Check the price lines' using errcode = '22023';
  end if;
  select coalesce(sum(by_rate.net), 0), coalesce(sum(round(by_rate.net * by_rate.vat_rate / 100, 2)), 0)
  into new.net, calculated_vat
  from (
    select l.vat_rate, sum(round(l.quantity * l.unit_price, 2)) as net
    from jsonb_to_recordset(new.lines) as l(quantity numeric, unit_price numeric, vat_rate numeric)
    group by l.vat_rate
  ) by_rate;
  new.vat := case when new.vat_treatment = 'standard' then calculated_vat else 0 end;
  new.reverse_charge_vat := case when new.vat_treatment = 'reverse_charge' then calculated_vat else 0 end;
  new.total := new.net + new.vat;
  return new;
end;
$$;
revoke all on function public.set_proposal_totals() from public, anon, authenticated;
create trigger proposals_set_totals
  before insert or update on public.proposals
  for each row execute function public.set_proposal_totals();

create or replace function public.send_proposal(target_proposal uuid)
returns public.proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.proposals;
  profile public.billing_profiles;
  customer public.customers;
  digits text;
begin
  select * into proposal from public.proposals where id = target_proposal for update;
  if not found or not public.can_manage_work(proposal.organisation_id) then
    raise exception 'Proposal not found' using errcode = '42501';
  end if;
  if proposal.status <> 'draft' then
    raise exception 'This proposal has already been finalised' using errcode = '22023';
  end if;
  if proposal.net <= 0 then
    raise exception 'The proposal total must be more than zero' using errcode = '22023';
  end if;
  if proposal.valid_until < current_date then
    raise exception 'The valid until date has passed' using errcode = '22023';
  end if;
  select * into profile from public.billing_profiles
  where organisation_id = proposal.organisation_id for update;
  if not found then
    raise exception 'Ask an owner to add your business details on the Invoices page first' using errcode = '22023';
  end if;
  select * into customer from public.customers
  where id = proposal.customer_id and organisation_id = proposal.organisation_id;
  if proposal.vat_treatment <> 'none' and profile.vat_number is null then
    raise exception 'Your business has no VAT number, so VAT cannot be added' using errcode = '22023';
  end if;
  if proposal.vat_treatment = 'reverse_charge' and customer.vat_number is null then
    raise exception 'The reverse charge needs the customer''s VAT number' using errcode = '22023';
  end if;

  digits := profile.next_proposal_number::text;
  update public.billing_profiles set next_proposal_number = next_proposal_number + 1 where id = profile.id;
  update public.proposals set
    status = 'sent',
    number = 'PRO-' || lpad(digits, greatest(4, length(digits)), '0'),
    sent_at = now(),
    public_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    -- No bank details: those belong on the invoice.
    seller = jsonb_build_object(
      'business_name', profile.business_name, 'address', profile.address, 'email', profile.email,
      'phone', profile.phone, 'company_number', profile.company_number, 'vat_number', profile.vat_number
    ),
    buyer = jsonb_build_object(
      'name', customer.name, 'contact_name', customer.contact_name, 'email', customer.email,
      'address', customer.address, 'vat_number', customer.vat_number
    )
  where id = proposal.id
  returning * into proposal;
  return proposal;
end;
$$;

-- For answers given by phone or in person, or to take an offer back.
create or replace function public.close_proposal(target_proposal uuid, outcome text, responder text)
returns public.proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.proposals;
begin
  select * into proposal from public.proposals where id = target_proposal for update;
  if not found or not public.can_manage_work(proposal.organisation_id) then
    raise exception 'Proposal not found' using errcode = '42501';
  end if;
  if proposal.status <> 'sent' then
    raise exception 'This proposal is not waiting for an answer' using errcode = '22023';
  end if;
  if outcome is null or outcome not in ('accepted', 'declined', 'withdrawn') then
    raise exception 'Choose an outcome' using errcode = '22023';
  end if;
  if outcome <> 'withdrawn' and length(trim(coalesce(responder, ''))) not between 2 and 120 then
    raise exception 'Enter who gave the answer' using errcode = '22023';
  end if;
  update public.proposals set
    status = outcome, responded_at = now(),
    responded_by = case when outcome = 'withdrawn' then null else trim(responder) || ' (recorded by us)' end
  where id = proposal.id
  returning * into proposal;
  return proposal;
end;
$$;

create or replace function public.get_public_proposal(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'number', p.number, 'title', p.title, 'status', p.status, 'sent_at', p.sent_at, 'valid_until', p.valid_until,
    'introduction', p.introduction, 'scope', p.scope, 'exclusions', p.exclusions, 'terms', p.terms,
    'vat_treatment', p.vat_treatment, 'lines', p.lines, 'net', p.net, 'vat', p.vat,
    'reverse_charge_vat', p.reverse_charge_vat, 'total', p.total, 'seller', p.seller, 'buyer', p.buyer,
    'responded_at', p.responded_at, 'responded_by', p.responded_by
  )
  from public.proposals p
  where token ~ '^[0-9a-f]{64}$' and p.public_token = token and p.status <> 'draft';
$$;

create or replace function public.respond_to_proposal(token text, accept boolean, responder text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.proposals;
begin
  if token is null or token !~ '^[0-9a-f]{64}$' or accept is null then
    raise exception 'Proposal not found' using errcode = '22023';
  end if;
  select * into proposal from public.proposals where public_token = token for update;
  if not found then
    raise exception 'Proposal not found' using errcode = '22023';
  end if;
  if proposal.status <> 'sent' then
    raise exception 'This proposal has already been answered or withdrawn' using errcode = '22023';
  end if;
  if proposal.valid_until < (now() at time zone 'Europe/London')::date then
    raise exception 'This proposal has expired. Ask for an updated one' using errcode = '22023';
  end if;
  if length(trim(coalesce(responder, ''))) not between 2 and 100 then
    raise exception 'Enter your full name' using errcode = '22023';
  end if;
  update public.proposals set
    status = case when accept then 'accepted' else 'declined' end,
    responded_at = now(), responded_by = trim(responder)
  where id = proposal.id
  returning * into proposal;
  return proposal.status;
end;
$$;

-- Turns all or part of an accepted proposal into a draft invoice. Stage payments always add up exactly.
create or replace function public.invoice_proposal(target_proposal uuid, percent integer)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.proposals;
  invoice public.invoices;
  invoice_lines jsonb;
  terms_days integer;
  today date := (now() at time zone 'Europe/London')::date;
begin
  select * into proposal from public.proposals where id = target_proposal for update;
  if not found or not public.can_manage_finance(proposal.organisation_id) then
    raise exception 'Proposal not found' using errcode = '42501';
  end if;
  if proposal.status <> 'accepted' then
    raise exception 'Only an accepted proposal can be invoiced' using errcode = '22023';
  end if;
  if percent is null or percent < 1 or percent > 100 - proposal.invoiced_percent then
    raise exception 'Choose a percentage that has not been invoiced yet' using errcode = '22023';
  end if;

  if percent = 100 then
    invoice_lines := proposal.lines;
  else
    select jsonb_agg(jsonb_build_object(
      'description', left(proposal.title, 200) || ': ' || percent || '% stage payment'
        || case when part.is_labour then ', labour' else ', materials' end,
      'quantity', 1, 'unit_price', part.amount, 'vat_rate', part.vat_rate, 'is_labour', part.is_labour
    ) order by part.is_labour desc, part.vat_rate desc)
    into invoice_lines
    from (
      select g.vat_rate, g.is_labour,
        round(g.net * (proposal.invoiced_percent + percent) / 100, 2)
          - round(g.net * proposal.invoiced_percent / 100, 2) as amount
      from (
        select l.vat_rate, l.is_labour, sum(round(l.quantity * l.unit_price, 2)) as net
        from jsonb_to_recordset(proposal.lines)
          as l(quantity numeric, unit_price numeric, vat_rate numeric, is_labour boolean)
        group by l.vat_rate, l.is_labour
      ) g
    ) part
    where part.amount > 0;
  end if;
  if invoice_lines is null or exists (
    select 1 from jsonb_to_recordset(invoice_lines) as l(unit_price numeric) where l.unit_price > 1000000
  ) then
    raise exception 'This stage cannot be invoiced as one line. Create the invoice by hand' using errcode = '22023';
  end if;

  select b.payment_terms_days into terms_days from public.billing_profiles b
  where b.organisation_id = proposal.organisation_id;
  insert into public.invoices (
    organisation_id, customer_id, issue_date, supply_date, due_date, reference, vat_treatment, lines
  ) values (
    proposal.organisation_id, proposal.customer_id, today, today, today + coalesce(terms_days, 30),
    proposal.number, proposal.vat_treatment, invoice_lines
  ) returning * into invoice;
  update public.proposals set invoiced_percent = invoiced_percent + percent where id = proposal.id;
  return invoice;
end;
$$;

create or replace function public.claim_proposal_email(target_proposal uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.proposals;
  daily_limit integer;
  used integer;
begin
  select * into proposal from public.proposals where id = target_proposal;
  if not found or not public.can_manage_work(proposal.organisation_id) then
    raise exception 'Proposal not found' using errcode = '42501';
  end if;
  if proposal.status <> 'sent' then
    raise exception 'Only a proposal waiting for an answer can be emailed' using errcode = '22023';
  end if;
  if proposal.buyer ->> 'email' is null then
    raise exception 'This customer had no email address when the proposal was finalised' using errcode = '22023';
  end if;
  -- Shares one daily limit with invoices.
  select case when o.created_at < now() - interval '7 days' then 50 else 10 end into daily_limit
  from public.organisations o where o.id = proposal.organisation_id;
  insert into public.invoice_email_usage as usage (organisation_id, used_on, sent)
  values (proposal.organisation_id, current_date, 1)
  on conflict (organisation_id, used_on)
    do update set sent = usage.sent + 1 where usage.sent < daily_limit
  returning sent into used;
  if used is null then
    raise exception 'Your company has reached today''s email limit' using errcode = '54000';
  end if;
  update public.proposals set last_sent_at = now() where id = proposal.id;
  return jsonb_build_object(
    'number', proposal.number, 'token', proposal.public_token, 'to', proposal.buyer ->> 'email',
    'customer', coalesce(proposal.buyer ->> 'contact_name', proposal.buyer ->> 'name'),
    'business', proposal.seller ->> 'business_name', 'reply_to', proposal.seller ->> 'email',
    'balance', proposal.total, 'due_date', proposal.valid_until
  );
end;
$$;

-- Lets managers write proposals without seeing the company's bank details.
create or replace function public.get_seller_details(target_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id, 'business_name', b.business_name, 'address', b.address, 'email', b.email, 'phone', b.phone,
    'company_number', b.company_number, 'vat_number', b.vat_number, 'payment_terms_days', b.payment_terms_days
  )
  from public.billing_profiles b
  where b.organisation_id = target_org and public.can_manage_work(target_org);
$$;
revoke all on function public.get_seller_details(uuid) from public, anon;
grant execute on function public.get_seller_details(uuid) to authenticated;

revoke all on function public.send_proposal(uuid) from public, anon;
revoke all on function public.close_proposal(uuid, text, text) from public, anon;
revoke all on function public.invoice_proposal(uuid, integer) from public, anon;
revoke all on function public.claim_proposal_email(uuid) from public, anon;
revoke all on function public.get_public_proposal(text) from public;
revoke all on function public.respond_to_proposal(text, boolean, text) from public;
grant execute on function public.send_proposal(uuid) to authenticated;
grant execute on function public.close_proposal(uuid, text, text) to authenticated;
grant execute on function public.invoice_proposal(uuid, integer) to authenticated;
grant execute on function public.claim_proposal_email(uuid) to authenticated;
grant execute on function public.get_public_proposal(text) to anon, authenticated;
grant execute on function public.respond_to_proposal(text, boolean, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. API access
-- ---------------------------------------------------------------------------
revoke all on public.industry_records, public.proposals from anon, authenticated;
grant select, insert, update, delete on public.industry_records to authenticated;
grant select, delete on public.proposals to authenticated;
grant insert (
  organisation_id, customer_id, record_id, template, title, valid_until, introduction, scope, exclusions, terms,
  vat_treatment, lines
) on public.proposals to authenticated;
grant update (
  customer_id, record_id, template, title, valid_until, introduction, scope, exclusions, terms, vat_treatment, lines
) on public.proposals to authenticated;

create trigger industry_records_audit after insert or update or delete on public.industry_records
  for each row execute function public.write_audit_event();
create trigger proposals_audit after insert or update or delete on public.proposals
  for each row execute function public.write_audit_event();
