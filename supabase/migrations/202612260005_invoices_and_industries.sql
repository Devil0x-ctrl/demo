-- Invoicing, company licences and insurance, and more industries.
-- Totals, invoice numbers and status changes are decided here, never by the browser.

-- ---------------------------------------------------------------------------
-- 1. Industries
-- ---------------------------------------------------------------------------
alter table public.organisations drop constraint organisations_industry_check;
alter table public.organisations add constraint organisations_industry_check
  check (industry is null or industry in (
    'charity', 'business_consulting', 'construction', 'education', 'healthcare',
    'legal_services', 'lettings', 'hr_services', 'general'
  ));

-- ---------------------------------------------------------------------------
-- 2. Company licences, memberships and insurance
-- ---------------------------------------------------------------------------
create table public.company_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  provider text check (length(provider) <= 160),
  reference text check (length(reference) <= 100),
  expires_on date,
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index company_records_org_expiry_idx on public.company_records (organisation_id, expires_on);
alter table public.company_records enable row level security;
create policy "HR roles can manage company records" on public.company_records
  for all to authenticated
  using (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner','admin','hr_manager']::public.org_role[]));

-- ---------------------------------------------------------------------------
-- 3. Invoice tables
-- ---------------------------------------------------------------------------
create or replace function public.can_manage_finance(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org, array['owner','admin','payroll']::public.org_role[]);
$$;
revoke all on function public.can_manage_finance(uuid) from public, anon;
grant execute on function public.can_manage_finance(uuid) to authenticated;

-- Kept apart from organisations, because bank details must not be readable by every member.
create table public.billing_profiles (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null unique references public.organisations(id) on delete cascade,
  business_name text not null check (length(trim(business_name)) between 2 and 160),
  address text not null check (length(trim(address)) between 5 and 500),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  phone text check (length(phone) <= 40),
  company_number text check (length(company_number) <= 20),
  vat_number text check (vat_number ~ '^GB([0-9]{9}|[0-9]{12})$'),
  bank_account_name text check (length(bank_account_name) <= 100),
  sort_code text check (sort_code ~ '^[0-9]{2}-[0-9]{2}-[0-9]{2}$'),
  account_number text check (account_number ~ '^[0-9]{8}$'),
  payment_terms_days integer not null default 30 check (payment_terms_days between 0 and 120),
  invoice_prefix text not null default 'INV-' check (invoice_prefix ~ '^[A-Z0-9-]{0,10}$'),
  next_invoice_number integer not null default 1 check (next_invoice_number between 1 and 99999999),
  footer_note text check (length(footer_note) <= 500),
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  contact_name text check (length(contact_name) <= 160),
  email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  address text not null check (length(trim(address)) between 5 and 500),
  vat_number text check (vat_number ~ '^GB([0-9]{9}|[0-9]{12})$'),
  created_at timestamptz not null default now(),
  unique (organisation_id, id)
);

create or replace function public.valid_invoice_lines(lines jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  line jsonb;
begin
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 50 then
    return false;
  end if;
  for line in select value from jsonb_array_elements(lines) loop
    if jsonb_typeof(line) is distinct from 'object'
      or jsonb_typeof(line -> 'description') is distinct from 'string'
      or length(trim(line ->> 'description')) not between 1 and 300
      or jsonb_typeof(line -> 'quantity') is distinct from 'number'
      or (line ->> 'quantity')::numeric <= 0
      or (line ->> 'quantity')::numeric > 100000
      or (line ->> 'quantity')::numeric <> round((line ->> 'quantity')::numeric, 3)
      or jsonb_typeof(line -> 'unit_price') is distinct from 'number'
      or (line ->> 'unit_price')::numeric < 0
      or (line ->> 'unit_price')::numeric > 1000000
      or (line ->> 'unit_price')::numeric <> round((line ->> 'unit_price')::numeric, 2)
      or jsonb_typeof(line -> 'vat_rate') is distinct from 'number'
      or (line ->> 'vat_rate')::numeric not in (0, 5, 20)
      or jsonb_typeof(line -> 'is_labour') is distinct from 'boolean'
    then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  customer_id uuid not null,
  number text,
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void')),
  issue_date date not null,
  supply_date date not null,
  due_date date not null,
  reference text check (length(reference) <= 100),
  notes text check (length(notes) <= 1000),
  vat_treatment text not null default 'none' check (vat_treatment in ('none', 'standard', 'reverse_charge')),
  cis_rate integer not null default 0 check (cis_rate in (0, 20, 30)),
  lines jsonb not null check (public.valid_invoice_lines(lines)),
  net numeric(14,2) not null default 0,
  vat numeric(14,2) not null default 0,
  reverse_charge_vat numeric(14,2) not null default 0,
  cis_deduction numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  amount_paid numeric(14,2) not null default 0,
  seller jsonb,
  buyer jsonb,
  public_token text unique,
  issued_at timestamptz,
  last_sent_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (due_date >= issue_date),
  check (amount_paid between 0 and total),
  check (status = 'draft' or (number is not null and seller is not null and buyer is not null and public_token is not null)),
  unique (organisation_id, number),
  foreign key (organisation_id, customer_id) references public.customers(organisation_id, id)
);
create index invoices_org_status_idx on public.invoices (organisation_id, status, due_date);

alter table public.billing_profiles enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;

create policy "Finance roles can manage billing details" on public.billing_profiles
  for all to authenticated
  using (public.can_manage_finance(organisation_id)) with check (public.can_manage_finance(organisation_id));
create policy "Finance roles can manage customers" on public.customers
  for all to authenticated
  using (public.can_manage_finance(organisation_id)) with check (public.can_manage_finance(organisation_id));
create policy "Finance roles can read invoices" on public.invoices
  for select to authenticated using (public.can_manage_finance(organisation_id));
create policy "Finance roles can create draft invoices" on public.invoices
  for insert to authenticated with check (public.can_manage_finance(organisation_id) and status = 'draft');
create policy "Finance roles can edit draft invoices" on public.invoices
  for update to authenticated
  using (public.can_manage_finance(organisation_id) and status = 'draft')
  with check (public.can_manage_finance(organisation_id) and status = 'draft');
create policy "Finance roles can delete draft invoices" on public.invoices
  for delete to authenticated using (public.can_manage_finance(organisation_id) and status = 'draft');

-- ---------------------------------------------------------------------------
-- 4. Totals
-- ---------------------------------------------------------------------------
create or replace function public.set_invoice_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  calculated_vat numeric;
  labour numeric;
begin
  -- An issued invoice keeps the figures the customer was given.
  if tg_op = 'UPDATE' and old.status <> 'draft' then
    return new;
  end if;
  if not public.valid_invoice_lines(new.lines) then
    raise exception 'Check the invoice lines' using errcode = '22023';
  end if;

  select
    coalesce(sum(round(l.quantity * l.unit_price, 2)), 0),
    coalesce(sum(round(l.quantity * l.unit_price, 2)) filter (where l.is_labour), 0)
  into new.net, labour
  from jsonb_to_recordset(new.lines) as l(quantity numeric, unit_price numeric, is_labour boolean);

  -- VAT is worked out once per rate, then rounded.
  select coalesce(sum(round(by_rate.net * by_rate.vat_rate / 100, 2)), 0) into calculated_vat
  from (
    select l.vat_rate, sum(round(l.quantity * l.unit_price, 2)) as net
    from jsonb_to_recordset(new.lines) as l(quantity numeric, unit_price numeric, vat_rate numeric)
    group by l.vat_rate
  ) by_rate;

  new.vat := case when new.vat_treatment = 'standard' then calculated_vat else 0 end;
  new.reverse_charge_vat := case when new.vat_treatment = 'reverse_charge' then calculated_vat else 0 end;
  new.cis_deduction := round(labour * new.cis_rate / 100, 2);
  new.total := new.net + new.vat - new.cis_deduction;
  return new;
end;
$$;
revoke all on function public.set_invoice_totals() from public, anon, authenticated;
create trigger invoices_set_totals
  before insert or update on public.invoices
  for each row execute function public.set_invoice_totals();

-- ---------------------------------------------------------------------------
-- 5. Issuing, payments and cancelling
-- ---------------------------------------------------------------------------
create or replace function public.issue_invoice(target_invoice uuid)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  invoice public.invoices;
  profile public.billing_profiles;
  customer public.customers;
  digits text;
begin
  select * into invoice from public.invoices where id = target_invoice for update;
  if not found or not public.can_manage_finance(invoice.organisation_id) then
    raise exception 'Invoice not found' using errcode = '42501';
  end if;
  if invoice.status <> 'draft' then
    raise exception 'This invoice has already been issued' using errcode = '22023';
  end if;
  if invoice.net <= 0 then
    raise exception 'The invoice total must be more than zero' using errcode = '22023';
  end if;

  -- Locking this row gives two people issuing at once different numbers, with no gaps.
  select * into profile from public.billing_profiles
  where organisation_id = invoice.organisation_id for update;
  if not found then
    raise exception 'Add your invoice details first' using errcode = '22023';
  end if;
  select * into customer from public.customers
  where id = invoice.customer_id and organisation_id = invoice.organisation_id;

  if invoice.vat_treatment <> 'none' and profile.vat_number is null then
    raise exception 'Add your VAT number before charging VAT' using errcode = '22023';
  end if;
  if invoice.vat_treatment = 'reverse_charge' and customer.vat_number is null then
    raise exception 'The reverse charge needs the customer''s VAT number' using errcode = '22023';
  end if;

  digits := profile.next_invoice_number::text;
  update public.billing_profiles set next_invoice_number = next_invoice_number + 1 where id = profile.id;

  update public.invoices set
    status = 'issued',
    number = profile.invoice_prefix || lpad(digits, greatest(4, length(digits)), '0'),
    issued_at = now(),
    public_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    seller = jsonb_build_object(
      'business_name', profile.business_name, 'address', profile.address, 'email', profile.email,
      'phone', profile.phone, 'company_number', profile.company_number, 'vat_number', profile.vat_number,
      'bank_account_name', profile.bank_account_name, 'sort_code', profile.sort_code,
      'account_number', profile.account_number, 'footer_note', profile.footer_note
    ),
    buyer = jsonb_build_object(
      'name', customer.name, 'contact_name', customer.contact_name, 'email', customer.email,
      'address', customer.address, 'vat_number', customer.vat_number
    )
  where id = invoice.id
  returning * into invoice;
  return invoice;
end;
$$;

create or replace function public.record_invoice_payment(target_invoice uuid, amount numeric)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  invoice public.invoices;
begin
  select * into invoice from public.invoices where id = target_invoice for update;
  if not found or not public.can_manage_finance(invoice.organisation_id) then
    raise exception 'Invoice not found' using errcode = '42501';
  end if;
  if invoice.status <> 'issued' then
    raise exception 'Payments can only be added to an unpaid invoice' using errcode = '22023';
  end if;
  if amount is null or amount <= 0 or amount <> round(amount, 2) or amount > invoice.total - invoice.amount_paid then
    raise exception 'Enter an amount up to the balance due' using errcode = '22023';
  end if;
  update public.invoices i set
    amount_paid = i.amount_paid + record_invoice_payment.amount,
    status = case when i.amount_paid + record_invoice_payment.amount = i.total then 'paid' else i.status end
  where i.id = invoice.id
  returning * into invoice;
  return invoice;
end;
$$;

create or replace function public.void_invoice(target_invoice uuid)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  invoice public.invoices;
begin
  select * into invoice from public.invoices where id = target_invoice for update;
  if not found or not public.can_manage_finance(invoice.organisation_id) then
    raise exception 'Invoice not found' using errcode = '42501';
  end if;
  if invoice.status <> 'issued' or invoice.amount_paid > 0 then
    raise exception 'Only an unpaid invoice can be cancelled' using errcode = '22023';
  end if;
  update public.invoices set status = 'void' where id = invoice.id returning * into invoice;
  return invoice;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Customer link and email allowance
-- ---------------------------------------------------------------------------
-- The link holds 244 random bits, so it cannot be guessed. Only what is printed on the invoice is returned.
create or replace function public.get_public_invoice(token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'number', i.number, 'status', i.status, 'issue_date', i.issue_date, 'supply_date', i.supply_date,
    'due_date', i.due_date, 'reference', i.reference, 'notes', i.notes, 'vat_treatment', i.vat_treatment,
    'cis_rate', i.cis_rate, 'lines', i.lines, 'net', i.net, 'vat', i.vat,
    'reverse_charge_vat', i.reverse_charge_vat, 'cis_deduction', i.cis_deduction, 'total', i.total,
    'amount_paid', i.amount_paid, 'seller', i.seller, 'buyer', i.buyer
  )
  from public.invoices i
  where token ~ '^[0-9a-f]{64}$' and i.public_token = token and i.status <> 'draft';
$$;

create table public.invoice_email_usage (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  used_on date not null default current_date,
  sent integer not null default 0,
  primary key (organisation_id, used_on)
);
alter table public.invoice_email_usage enable row level security;

-- Called by the server just before sending. New companies get a lower limit, to stop misuse for spam.
create or replace function public.claim_invoice_email(target_invoice uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  invoice public.invoices;
  daily_limit integer;
  used integer;
begin
  select * into invoice from public.invoices where id = target_invoice;
  if not found or not public.can_manage_finance(invoice.organisation_id) then
    raise exception 'Invoice not found' using errcode = '42501';
  end if;
  if invoice.status <> 'issued' then
    raise exception 'Only an unpaid, issued invoice can be emailed' using errcode = '22023';
  end if;
  if invoice.buyer ->> 'email' is null then
    raise exception 'This customer had no email address when the invoice was issued' using errcode = '22023';
  end if;

  select case when o.created_at < now() - interval '7 days' then 50 else 10 end into daily_limit
  from public.organisations o where o.id = invoice.organisation_id;
  insert into public.invoice_email_usage as usage (organisation_id, used_on, sent)
  values (invoice.organisation_id, current_date, 1)
  on conflict (organisation_id, used_on)
    do update set sent = usage.sent + 1 where usage.sent < daily_limit
  returning sent into used;
  if used is null then
    raise exception 'Your company has reached today''s email limit' using errcode = '54000';
  end if;

  update public.invoices set last_sent_at = now() where id = invoice.id;
  return jsonb_build_object(
    'number', invoice.number, 'token', invoice.public_token, 'to', invoice.buyer ->> 'email',
    'customer', coalesce(invoice.buyer ->> 'contact_name', invoice.buyer ->> 'name'),
    'business', invoice.seller ->> 'business_name', 'reply_to', invoice.seller ->> 'email',
    'balance', invoice.total - invoice.amount_paid, 'due_date', invoice.due_date
  );
end;
$$;

revoke all on function public.issue_invoice(uuid) from public, anon;
revoke all on function public.record_invoice_payment(uuid, numeric) from public, anon;
revoke all on function public.void_invoice(uuid) from public, anon;
revoke all on function public.claim_invoice_email(uuid) from public, anon;
revoke all on function public.get_public_invoice(text) from public;
grant execute on function public.issue_invoice(uuid) to authenticated;
grant execute on function public.record_invoice_payment(uuid, numeric) to authenticated;
grant execute on function public.void_invoice(uuid) to authenticated;
grant execute on function public.claim_invoice_email(uuid) to authenticated;
grant execute on function public.get_public_invoice(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. API access. Only the listed columns can be written directly.
-- ---------------------------------------------------------------------------
revoke all on public.company_records, public.billing_profiles, public.customers, public.invoices,
  public.invoice_email_usage from anon, authenticated;
grant select, insert, update, delete on public.company_records, public.customers to authenticated;
grant select, insert on public.billing_profiles to authenticated;
grant update (
  business_name, address, email, phone, company_number, vat_number, bank_account_name, sort_code,
  account_number, payment_terms_days, footer_note
) on public.billing_profiles to authenticated;
grant select, delete on public.invoices to authenticated;
grant insert (
  organisation_id, customer_id, issue_date, supply_date, due_date, reference, notes, vat_treatment, cis_rate, lines
) on public.invoices to authenticated;
grant update (
  customer_id, issue_date, supply_date, due_date, reference, notes, vat_treatment, cis_rate, lines
) on public.invoices to authenticated;

create trigger company_records_audit after insert or update or delete on public.company_records
  for each row execute function public.write_audit_event();
create trigger billing_profiles_audit after insert or update or delete on public.billing_profiles
  for each row execute function public.write_audit_event();
create trigger invoices_audit after insert or update or delete on public.invoices
  for each row execute function public.write_audit_event();
