-- Donations from other platforms: files, linked accounts and private receiving links.
-- One gift is stored once, however many times or ways it arrives.

alter table public.industry_records
  add column external_ref text check (length(external_ref) between 3 and 200),
  add column payment_ref text check (length(payment_ref) between 3 and 200);
create unique index industry_records_external_ref_idx
  on public.industry_records (organisation_id, module, external_ref) where external_ref is not null;
create index industry_records_payment_ref_idx
  on public.industry_records (organisation_id, module, payment_ref) where payment_ref is not null;

-- ---------------------------------------------------------------------------
-- 1. Linked accounts. Their keys are locked and stored like every other key.
-- ---------------------------------------------------------------------------
alter table public.integrations drop constraint integrations_kind_check;
alter table public.integrations add constraint integrations_kind_check
  check (kind in ('slack', 'teams', 'companies_house', 'bank_holidays', 'downloads', 'donorbox', 'stripe'));

create or replace function public.save_integration_secret(target_org uuid, target_kind text, new_ciphertext text)
returns public.integrations language plpgsql security definer set search_path = '' as $$
declare
  saved public.integrations;
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if target_kind is null or target_kind not in ('slack', 'teams', 'companies_house', 'donorbox', 'stripe') then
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

-- The locked key, for the server to collect donations with. Only people who may manage donations can start that.
create or replace function public.get_donation_account(target_org uuid, target_kind text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ciphertext', s.ciphertext, 'last_sync', i.settings ->> 'last_sync',
    'gift_aid_by', i.settings ->> 'gift_aid_by')
  from public.integrations i join public.integration_secrets s on s.integration_id = i.id
  where i.organisation_id = target_org and i.kind = target_kind and target_kind in ('donorbox', 'stripe')
    and public.can_manage_work(target_org);
$$;

create or replace function public.finish_donation_sync(target_org uuid, target_kind text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_work(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.integrations
  set settings = settings || jsonb_build_object('last_sync', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  where organisation_id = target_org and kind = target_kind and target_kind in ('donorbox', 'stripe');
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Saving donations. Private: only the two functions below may call it, after their own checks.
-- ---------------------------------------------------------------------------
create or replace function public.store_donations(target_org uuid, donations jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  details jsonb;
  existing public.industry_records;
  new_ref text;
  new_payment text;
  returned numeric;
  gave_back numeric;
  added integer := 0;
  updated integer := 0;
  repeated integer := 0;
  refused integer := 0;
begin
  if jsonb_typeof(donations) is distinct from 'array' or jsonb_array_length(donations) > 500 then
    raise exception 'Send up to 500 donations at a time' using errcode = '22023';
  end if;
  -- Two imports at once wait for each other, so neither can miss the other's gifts.
  perform pg_advisory_xact_lock(hashtextextended('donations:' || target_org::text, 0));

  for item in select value from jsonb_array_elements(donations) loop
    new_ref := item ->> 'external_ref';
    new_payment := nullif(item ->> 'payment_ref', '');
    details := null;
    if jsonb_typeof(item -> 'data') = 'object' then
      -- Only known answers are kept, whatever was sent.
      select jsonb_object_agg(d.key, d.value) into details from jsonb_each(item -> 'data') d
      where d.key in ('kind', 'amount', 'received_on', 'frequency', 'gift_aid', 'gift_aid_by', 'declaration_on', 'fund',
        'platform', 'campaign', 'fee', 'refunded_amount', 'donor_title', 'email', 'house', 'postcode', 'notes');
    end if;
    if details is null or not public.valid_record_data(details)
      or coalesce(length(trim(item ->> 'title')), 0) not between 1 and 200
      or coalesce(length(new_ref), 0) not between 3 and 200
      or coalesce(length(new_payment), 3) not between 3 and 200
      or coalesce(item ->> 'status', '') not in ('received', 'refunded')
      or coalesce(details ->> 'kind', '') not in ('one_off', 'regular', 'sponsored', 'corporate', 'legacy')
      or jsonb_typeof(details -> 'amount') is distinct from 'number'
      or jsonb_typeof(coalesce(details -> 'fee', '0')) <> 'number'
      or jsonb_typeof(coalesce(details -> 'refunded_amount', '0')) <> 'number'
      or coalesce(details ->> 'received_on', '') !~ '^[12][0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
      or coalesce(details ->> 'gift_aid', 'no') not in ('yes', 'no')
      or coalesce(details ->> 'gift_aid_by', 'us') not in ('us', 'platform')
      or coalesce(details ->> 'platform', '') !~ '^[a-z][a-z0-9_]{1,39}$'
    then
      refused := refused + 1;
      continue;
    end if;
    if (details ->> 'amount')::numeric not between 0 and 100000000
      -- The 31st of a shorter month has the right shape but is not a real day.
      or right(details ->> 'received_on', 2)::integer > extract(day from
        (left(details ->> 'received_on', 7) || '-01')::date + interval '1 month' - interval '1 day')
      or ((details ->> 'amount')::numeric = 0 and item ->> 'status' <> 'refunded') then
      refused := refused + 1;
      continue;
    end if;

    select * into existing from public.industry_records r
    where r.organisation_id = target_org and r.module = 'donations'
      and (r.external_ref = new_ref or (new_payment is not null and r.payment_ref = new_payment))
    order by (r.external_ref = new_ref) desc limit 1 for update;

    if existing.id is null then
      insert into public.industry_records (organisation_id, module, title, status, data, external_ref, payment_ref)
      values (target_org, 'donations', trim(item ->> 'title'), item ->> 'status', details, new_ref, new_payment);
      added := added + 1;
      continue;
    end if;

    -- The same card payment seen by two platforms. Stripe only knows the payment, so the other one is kept.
    if existing.external_ref is distinct from new_ref and existing.data ->> 'platform' = 'stripe'
      and details ->> 'platform' <> 'stripe' and existing.status = 'received' then
      update public.industry_records
      set title = trim(item ->> 'title'), status = item ->> 'status', data = existing.data || details, external_ref = new_ref
      where id = existing.id;
      updated := updated + 1;
      continue;
    end if;

    -- Money given back later is the one thing a repeat may change. Your own edits stay.
    returned := coalesce((details ->> 'refunded_amount')::numeric, 0);
    gave_back := case when jsonb_typeof(existing.data -> 'refunded_amount') = 'number'
      then (existing.data ->> 'refunded_amount')::numeric else 0 end;
    if returned > gave_back or (item ->> 'status' = 'refunded' and existing.status <> 'refunded') then
      update public.industry_records
      set status = case when item ->> 'status' = 'refunded' then 'refunded' else existing.status end,
        data = existing.data
          || jsonb_build_object('amount', details -> 'amount', 'refunded_amount', returned)
          || case when existing.status = 'claimed' then '{"overclaimed": "yes"}'::jsonb else '{}'::jsonb end
      where id = existing.id;
      updated := updated + 1;
    else
      repeated := repeated + 1;
    end if;
  end loop;
  return jsonb_build_object('added', added, 'updated', updated, 'repeated', repeated, 'refused', refused);
end;
$$;
revoke all on function public.store_donations(uuid, jsonb) from public, anon, authenticated;

create or replace function public.import_donations(target_org uuid, donations jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_work(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return public.store_donations(target_org, donations);
end;
$$;

-- Marks gifts as claimed after the charity has sent its Gift Aid claim. Anything not ready is left alone.
create or replace function public.mark_gift_aid_claimed(target_org uuid, target_records uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  changed integer;
begin
  if not public.can_manage_work(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.industry_records r set status = 'claimed'
  where r.organisation_id = target_org and r.module = 'donations' and r.id = any(target_records) and r.status = 'received'
    and r.data ->> 'gift_aid' = 'yes' and coalesce(r.data ->> 'gift_aid_by', 'us') = 'us'
    and coalesce(r.data ->> 'declaration_on', '') <> '';
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Private receiving links, for Zapier and platforms that can send each gift as it happens.
--    A link can only add donations. It can never read anything, and only its fingerprint is kept.
-- ---------------------------------------------------------------------------
create table public.donation_links (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  platform text not null check (platform ~ '^[a-z][a-z0-9_]{1,39}$'),
  gift_aid_by text not null check (gift_aid_by in ('us', 'platform')),
  token_hash text not null unique,
  received_count integer not null default 0,
  last_received_at timestamptz,
  day date not null default current_date,
  day_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (organisation_id, platform)
);
alter table public.donation_links enable row level security;
create policy "People who run donations or integrations can see links" on public.donation_links
  for select to authenticated
  using (public.can_manage_work(organisation_id) or public.can_manage_ai(organisation_id));
create policy "People who run integrations can switch off links" on public.donation_links
  for delete to authenticated using (public.can_manage_ai(organisation_id));
revoke all on public.donation_links from anon, authenticated;
grant select (id, organisation_id, platform, gift_aid_by, received_count, last_received_at, created_at), delete
  on public.donation_links to authenticated;

create or replace function public.create_donation_link(target_org uuid, target_platform text, claimed_by text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.can_manage_ai(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.donation_links (organisation_id, platform, gift_aid_by, token_hash)
  values (target_org, target_platform, claimed_by, encode(sha256(token::bytea), 'hex'))
  on conflict (organisation_id, platform) do update
  set token_hash = excluded.token_hash, gift_aid_by = excluded.gift_aid_by;
  return token;
end;
$$;

-- What the server needs to read a delivery: which platform it is, and nothing about the company.
create or replace function public.get_donation_link(token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('platform', l.platform, 'gift_aid_by', l.gift_aid_by)
  from public.donation_links l where token ~ '^[0-9a-f]{64}$' and l.token_hash = encode(sha256(token::bytea), 'hex');
$$;

create or replace function public.receive_donations(token text, donations jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  link public.donation_links;
  amount integer;
begin
  if token is null or token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  if jsonb_typeof(donations) is distinct from 'array' or jsonb_array_length(donations) not between 1 and 100 then
    raise exception 'Send between 1 and 100 donations' using errcode = '22023';
  end if;
  amount := jsonb_array_length(donations);
  select * into link from public.donation_links l
  where l.token_hash = encode(sha256(token::bytea), 'hex') for update;
  if not found then
    return null;
  end if;
  if link.day = current_date and link.day_count + amount > 5000 then
    raise exception 'This link has reached its limit for today' using errcode = '54000';
  end if;
  -- Every gift through a link belongs to that link's platform, whatever the message says.
  if exists (
    select 1 from jsonb_array_elements(donations) d where d.value #>> '{data,platform}' is distinct from link.platform
  ) then
    raise exception 'These donations belong to another platform' using errcode = '22023';
  end if;
  update public.donation_links
  set day = current_date, day_count = case when link.day = current_date then link.day_count else 0 end + amount,
    received_count = link.received_count + amount, last_received_at = now()
  where id = link.id;
  return public.store_donations(link.organisation_id, donations);
end;
$$;

do $$
declare
  signature text;
begin
  foreach signature in array array[
    'get_donation_account(uuid, text)', 'finish_donation_sync(uuid, text)', 'import_donations(uuid, jsonb)',
    'mark_gift_aid_claimed(uuid, uuid[])', 'create_donation_link(uuid, text, text)',
    'save_integration_secret(uuid, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', signature);
    execute format('grant execute on function public.%s to authenticated', signature);
  end loop;
  -- These two take the private link itself as proof, because a donation platform has no login.
  foreach signature in array array['get_donation_link(text)', 'receive_donations(text, jsonb)'] loop
    execute format('revoke all on function public.%s from public', signature);
    execute format('grant execute on function public.%s to anon, authenticated', signature);
  end loop;
end;
$$;
