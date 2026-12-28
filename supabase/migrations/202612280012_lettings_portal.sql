-- Private pages for tenants, landlords and tradespeople, with messages and photos on each repair.
-- Nobody on these pages has a login. The long random link is the key, and it opens only what it was made for.

-- ---------------------------------------------------------------------------
-- 1. Links, messages and photos
-- ---------------------------------------------------------------------------
create table public.portal_links (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  kind text not null check (kind in ('tenant', 'landlord', 'trade')),
  -- A tenancy for a tenant, and one repair for a tradesperson.
  record_id uuid,
  customer_id uuid,
  token text not null unique check (token ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'landlord') = (customer_id is not null)),
  check ((kind = 'landlord') = (record_id is null)),
  foreign key (organisation_id, record_id) references public.industry_records(organisation_id, id) on delete cascade,
  foreign key (organisation_id, customer_id) references public.customers(organisation_id, id) on delete cascade
);
create unique index portal_links_record_idx on public.portal_links (record_id) where record_id is not null;
create unique index portal_links_customer_idx on public.portal_links (customer_id) where customer_id is not null;

create table public.record_notes (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  record_id uuid not null,
  author_kind text not null check (author_kind in ('staff', 'tenant', 'landlord', 'trade')),
  author_name text not null check (length(trim(author_name)) between 1 and 200),
  body text not null check (length(trim(body)) between 1 and 2000),
  -- Who can read it besides the team.
  shared_with text[] not null default '{}' check (shared_with <@ array['tenant', 'landlord', 'trade']),
  link_id uuid references public.portal_links(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organisation_id, record_id) references public.industry_records(organisation_id, id) on delete cascade
);
create index record_notes_record_idx on public.record_notes (record_id, created_at);
create index record_notes_link_idx on public.record_notes (link_id, created_at) where link_id is not null;

create table public.portal_photos (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  record_id uuid not null,
  -- A small JPEG made in the sender's browser, which also removes where the photo was taken.
  image text not null check (length(image) <= 450000 and image ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'),
  added_by text not null check (added_by in ('staff', 'tenant', 'trade')),
  created_at timestamptz not null default now(),
  foreign key (organisation_id, record_id) references public.industry_records(organisation_id, id) on delete cascade
);
create index portal_photos_record_idx on public.portal_photos (record_id);

alter table public.portal_links enable row level security;
alter table public.record_notes enable row level security;
alter table public.portal_photos enable row level security;

create policy "Work roles can see links" on public.portal_links
  for select to authenticated using (public.can_manage_work(organisation_id));
create policy "Work roles can switch links off" on public.portal_links
  for delete to authenticated using (public.can_manage_work(organisation_id));
create policy "Work roles can read messages" on public.record_notes
  for select to authenticated using (public.can_manage_work(organisation_id));
create policy "Work roles can write messages" on public.record_notes
  for insert to authenticated
  with check (public.can_manage_work(organisation_id) and author_kind = 'staff' and link_id is null);
create policy "Work roles can see photos" on public.portal_photos
  for select to authenticated using (public.can_manage_work(organisation_id));
create policy "Work roles can delete photos" on public.portal_photos
  for delete to authenticated using (public.can_manage_work(organisation_id));

revoke all on public.portal_links, public.record_notes, public.portal_photos from anon, authenticated;
grant select, delete on public.portal_links to authenticated;
grant select on public.record_notes to authenticated;
grant insert (organisation_id, record_id, author_kind, author_name, body, shared_with) on public.record_notes to authenticated;
grant select, delete on public.portal_photos to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Making a link. The same person or job keeps the same link until it runs out or is switched off.
-- ---------------------------------------------------------------------------
create or replace function public.create_portal_link(target_org uuid, link_kind text, target uuid)
returns public.portal_links language plpgsql security definer set search_path = '' as $$
declare
  link public.portal_links;
  needed text := case link_kind when 'tenant' then 'tenancies' when 'trade' then 'repairs' end;
  days integer := case link_kind when 'trade' then 90 else 400 end;
begin
  if not public.can_manage_work(target_org) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if link_kind = 'landlord' then
    perform 1 from public.customers c where c.id = target and c.organisation_id = target_org for update;
  elsif needed is not null then
    perform 1 from public.industry_records r
    where r.id = target and r.organisation_id = target_org and r.module = needed for update;
  else
    raise exception 'Choose who the link is for' using errcode = '22023';
  end if;
  if not found then
    raise exception 'That record was not found' using errcode = '22023';
  end if;
  select * into link from public.portal_links l
  where l.organisation_id = target_org and target in (l.record_id, l.customer_id);
  if found and link.expires_at > now() + interval '7 days' then
    return link;
  end if;
  delete from public.portal_links l where l.id = link.id;
  insert into public.portal_links (organisation_id, kind, record_id, customer_id, token, expires_at)
  values (
    target_org, link_kind,
    case when link_kind <> 'landlord' then target end, case when link_kind = 'landlord' then target end,
    replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), now() + make_interval(days => days)
  ) returning * into link;
  return link;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. What each page shows. Built field by field, so nothing private slips through.
-- ---------------------------------------------------------------------------
create or replace function public.portal_link(link_token text)
returns public.portal_links language sql stable security definer set search_path = '' as $$
  select l.* from public.portal_links l
  where link_token ~ '^[0-9a-f]{64}$' and l.token = link_token and l.expires_at > now();
$$;

create or replace function public.portal_repair(repair public.industry_records, reader text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', repair.id, 'title', repair.title, 'status', repair.status, 'property_id', repair.parent_id,
    'kind', repair.data -> 'kind', 'priority', repair.data -> 'priority', 'reported_on', repair.data -> 'reported_on',
    'fix_by', repair.data -> 'fix_by', 'visit_on', repair.data -> 'visit_on',
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'author_kind', n.author_kind, 'author_name', n.author_name, 'body', n.body, 'created_at', n.created_at
      ) order by n.created_at)
      from public.record_notes n where n.record_id = repair.id and reader = any (n.shared_with)
    ), '[]'::jsonb)
  ) || case reader
    when 'landlord' then jsonb_build_object(
      'quote', repair.data -> 'quote', 'cost', repair.data -> 'cost', 'paid_by', repair.data -> 'paid_by',
      'landlord_approved', repair.data -> 'landlord_approved', 'approved_quote', repair.data -> 'approved_quote'
    )
    when 'trade' then jsonb_build_object(
      'quote', repair.data -> 'quote', 'cost', repair.data -> 'cost', 'job_details', repair.data -> 'job_details',
      'reported_by', repair.data -> 'reported_by', 'phone', repair.data -> 'phone', 'access', repair.data -> 'access',
      'photos', coalesce((
        select jsonb_agg(p.image order by p.created_at) from public.portal_photos p where p.record_id = repair.id
      ), '[]'::jsonb)
    )
    else '{}'::jsonb end;
$$;

-- A quote above the limit waits until the landlord has agreed at least that much.
create or replace function public.quote_needs_landlord(repair public.industry_records)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (p.data ->> 'spend_limit')::numeric > 0
      and (repair.data ->> 'quote')::numeric > (p.data ->> 'spend_limit')::numeric
      and (
        repair.data ->> 'landlord_approved' is null
        or (repair.data ->> 'approved_quote')::numeric < (repair.data ->> 'quote')::numeric
      )
    from public.industry_records p where p.id = repair.parent_id
  ), false);
$$;

create or replace function public.get_portal(token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  link public.portal_links;
  home public.industry_records;
  main public.industry_records;
  business jsonb;
begin
  select * into link from public.portal_link(token);
  if link.id is null then
    return null;
  end if;
  select jsonb_build_object('name', coalesce(b.business_name, o.name), 'phone', b.phone, 'email', b.email) into business
  from public.organisations o left join public.billing_profiles b on b.organisation_id = o.id
  where o.id = link.organisation_id limit 1;

  if link.kind = 'landlord' then
    return (
      select jsonb_build_object(
        'kind', 'landlord', 'business', business, 'name', coalesce(c.contact_name, c.name),
        'properties', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'title', p.title, 'status', p.status, 'monthly_rent', p.data -> 'monthly_rent',
            'gas_checked', case when p.data ->> 'has_gas' = 'yes' then p.data -> 'gas_checked' end,
            'electrical_checked', p.data -> 'electrical_checked', 'epc_date', p.data -> 'epc_date',
            'tenant', (
              select t.title from public.industry_records t
              where t.parent_id = p.id and t.module = 'tenancies' and t.status in ('active', 'notice')
              order by t.created_at desc limit 1
            )
          ) order by p.title)
          from public.industry_records p
          where p.organisation_id = link.organisation_id and p.module = 'properties' and p.customer_id = c.id
            and p.status <> 'off_market'
        ), '[]'::jsonb),
        'repairs', coalesce((
          select jsonb_agg(x.item) from (
            select public.portal_repair(r, 'landlord') || jsonb_build_object('needs_answer', public.quote_needs_landlord(r)) as item
            from public.industry_records r join public.industry_records p on p.id = r.parent_id
            where r.organisation_id = link.organisation_id and r.module = 'repairs'
              and p.module = 'properties' and p.customer_id = c.id
            order by r.created_at desc, r.id limit 50
          ) x
        ), '[]'::jsonb),
        'money', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', m.id, 'title', m.title, 'property_id', m.parent_id, 'kind', m.data -> 'kind', 'date', m.data -> 'date',
            'amount', m.data -> 'amount', 'fee_vat', m.data -> 'fee_vat'
          ) order by m.data ->> 'date', m.id)
          from public.industry_records m join public.industry_records p on p.id = m.parent_id
          where m.organisation_id = link.organisation_id and m.module = 'client_money'
            and p.module = 'properties' and p.customer_id = c.id
            and m.data ->> 'kind' not in ('deposit_in', 'deposit_out')
        ), '[]'::jsonb)
      )
      from public.customers c where c.id = link.customer_id
    );
  end if;

  select * into main from public.industry_records r where r.id = link.record_id;
  select * into home from public.industry_records r where r.id = main.parent_id;
  if link.kind = 'trade' then
    return jsonb_build_object(
      'kind', 'trade', 'business', business, 'address', home.title,
      'name', coalesce((
        select t.title from public.industry_records t
        where t.organisation_id = link.organisation_id and t.module = 'trades' and t.id::text = main.data ->> 'trade'
      ), main.data ->> 'contractor'),
      'repair', public.portal_repair(main, 'trade')
        || jsonb_build_object('waiting_for_landlord', public.quote_needs_landlord(main))
    );
  end if;

  return jsonb_build_object(
    'kind', 'tenant', 'business', business, 'address', home.title, 'name', main.title,
    'is_open', main.status <> 'ended',
    'rent', main.data -> 'monthly_rent',
    'gas_checked', case when home.data ->> 'has_gas' = 'yes' then home.data -> 'gas_checked' end,
    'electrical_checked', home.data -> 'electrical_checked', 'epc_rating', home.data -> 'epc_rating',
    'payments', coalesce((
      select jsonb_agg(x.item) from (
        select jsonb_build_object('date', m.data -> 'date', 'amount', m.data -> 'amount') as item
        from public.industry_records m
        where m.organisation_id = link.organisation_id and m.module = 'client_money'
          and m.data ->> 'kind' = 'rent_in' and m.data ->> 'tenancy' = main.id::text
        order by m.data ->> 'date' desc, m.id limit 12
      ) x
    ), '[]'::jsonb),
    'visits', coalesce((
      select jsonb_agg(jsonb_build_object('kind', v.data -> 'kind', 'date', v.data -> 'date', 'time', v.data -> 'time')
        order by v.data ->> 'date')
      from public.industry_records v
      where v.parent_id = home.id and v.module = 'inspections' and v.status = 'booked'
        and (v.data ->> 'tenancy' is null or v.data ->> 'tenancy' = main.id::text)
    ), '[]'::jsonb),
    -- Repairs from before they moved in belong to someone else.
    'repairs', coalesce((
      select jsonb_agg(x.item) from (
        select public.portal_repair(r, 'tenant') as item
        from public.industry_records r
        where r.parent_id = home.id and r.module = 'repairs'
          and coalesce(r.data ->> 'reported_on', '') >= coalesce(main.data ->> 'start_date', '')
          and (main.status <> 'ended' or exists (
            select 1 from public.record_notes n where n.record_id = r.id and n.link_id = link.id))
        order by r.created_at desc, r.id limit 30
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. What each page can do
-- ---------------------------------------------------------------------------
create or replace function public.portal_act(token text, action text, target uuid, answer jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  link public.portal_links;
  repair public.industry_records;
  home_id uuid;
  tenancy public.industry_records;
  today date := (now() at time zone 'Europe/London')::date;
  who text;
  words text := trim(coalesce(answer ->> 'message', ''));
  amount numeric;
  visit date;
  photo text;
  changes jsonb := '{}'::jsonb;
  next_status text;
  said text;
begin
  select * into link from public.portal_link(token);
  if link.id is null then
    raise exception 'This link has stopped working. Ask for a new one' using errcode = '22023';
  end if;
  -- One change at a time for each link, so the daily limit cannot be raced.
  perform 1 from public.portal_links l where l.id = link.id for update;
  if (select count(*) from public.record_notes n where n.link_id = link.id and n.created_at > now() - interval '1 day') >= 30 then
    raise exception 'This link has been used a lot today. Please call instead' using errcode = '54000';
  end if;
  if length(words) > 2000 then
    raise exception 'Keep the message under 2,000 characters' using errcode = '22023';
  end if;

  if link.kind = 'landlord' then
    select coalesce(c.contact_name, c.name) into who from public.customers c where c.id = link.customer_id;
  elsif link.kind = 'tenant' then
    select * into tenancy from public.industry_records r where r.id = link.record_id;
    who := tenancy.title;
    home_id := tenancy.parent_id;
  end if;

  if action = 'report' then
    if link.kind <> 'tenant' or tenancy.status = 'ended' then
      raise exception 'Repairs cannot be reported here' using errcode = '22023';
    end if;
    if length(trim(coalesce(answer ->> 'title', ''))) not between 3 and 200 then
      raise exception 'Say what is wrong' using errcode = '22023';
    end if;
    if coalesce(answer ->> 'kind', '') not in ('heating', 'plumbing', 'electrical', 'damp', 'appliance', 'security', 'other')
      or coalesce(answer ->> 'priority', '') not in ('emergency', 'urgent', 'routine') then
      raise exception 'Choose what needs fixing and how urgent it is' using errcode = '22023';
    end if;
    if length(coalesce(answer ->> 'phone', '')) > 40 or length(coalesce(answer ->> 'access', '')) > 300 then
      raise exception 'One of the answers is too long' using errcode = '22023';
    end if;
    if jsonb_typeof(coalesce(answer -> 'photos', '[]'::jsonb)) <> 'array'
      or jsonb_array_length(coalesce(answer -> 'photos', '[]'::jsonb)) > 3 then
      raise exception 'Add up to 3 photos' using errcode = '22023';
    end if;
    insert into public.industry_records (organisation_id, module, title, status, parent_id, data)
    values (link.organisation_id, 'repairs', trim(answer ->> 'title'), 'reported', home_id, jsonb_strip_nulls(jsonb_build_object(
      'kind', answer ->> 'kind', 'priority', answer ->> 'priority', 'reported_on', today::text,
      'fix_by', (today + case answer ->> 'priority' when 'emergency' then 1 when 'urgent' then 7 else 28 end)::text,
      'reported_by', who, 'phone', nullif(trim(answer ->> 'phone'), ''), 'access', nullif(trim(answer ->> 'access'), ''),
      'job_details', nullif(words, '')
    ))) returning * into repair;
    for photo in select jsonb_array_elements_text(coalesce(answer -> 'photos', '[]'::jsonb)) loop
      insert into public.portal_photos (organisation_id, record_id, image, added_by)
      values (link.organisation_id, repair.id, photo, 'tenant');
    end loop;
    insert into public.record_notes (organisation_id, record_id, author_kind, author_name, body, shared_with, link_id)
    values (link.organisation_id, repair.id, 'tenant', who, coalesce(nullif(words, ''), 'Reported this problem.'), '{tenant}', link.id);
    return;
  end if;

  -- Everything else is about one repair this link is allowed to touch.
  select r.* into repair from public.industry_records r
  where r.id = target and r.organisation_id = link.organisation_id and r.module = 'repairs'
    and case link.kind
      when 'trade' then r.id = link.record_id
      when 'tenant' then r.parent_id = home_id and tenancy.status <> 'ended'
        and coalesce(r.data ->> 'reported_on', '') >= coalesce(tenancy.data ->> 'start_date', '')
      else exists (
        select 1 from public.industry_records p
        where p.id = r.parent_id and p.module = 'properties' and p.customer_id = link.customer_id)
    end
  for update;
  if repair.id is null then
    raise exception 'That repair was not found' using errcode = '22023';
  end if;
  if link.kind = 'trade' then
    select coalesce((
      select t.title from public.industry_records t
      where t.organisation_id = link.organisation_id and t.module = 'trades' and t.id::text = repair.data ->> 'trade'
    ), nullif(trim(repair.data ->> 'contractor'), ''), 'Tradesperson') into who;
  end if;

  if action = 'message' then
    if words = '' then
      raise exception 'Write a message first' using errcode = '22023';
    end if;
    said := words;
  elsif repair.status = 'completed' then
    raise exception 'This repair is already finished' using errcode = '22023';

  elsif action = 'approve' and link.kind = 'landlord' then
    if not public.quote_needs_landlord(repair) then
      raise exception 'This quote is not waiting for an answer' using errcode = '22023';
    end if;
    -- The price must be the one they were looking at.
    if (answer ->> 'amount')::numeric is distinct from (repair.data ->> 'quote')::numeric then
      raise exception 'The price has changed. Reload the page to see it' using errcode = '22023';
    end if;
    if (answer ->> 'yes')::boolean then
      changes := jsonb_build_object('landlord_approved', today::text, 'approved_quote', repair.data -> 'quote');
      said := 'Agreed the quote of £' || to_char((repair.data ->> 'quote')::numeric, 'FM999,999,990.00') || '.';
    else
      said := 'Did not agree the quote of £' || to_char((repair.data ->> 'quote')::numeric, 'FM999,999,990.00') || '.';
    end if;

  elsif action = 'quote' and link.kind = 'trade' and repair.status <> 'done' then
    amount := round((answer ->> 'amount')::numeric, 2);
    if amount is null or amount <= 0 or amount > 1000000 then
      raise exception 'Enter your price' using errcode = '22023';
    end if;
    changes := jsonb_build_object('quote', amount);
    next_status := 'quoted';
    said := 'Quoted £' || to_char(amount, 'FM999,999,990.00') || '.';

  elsif action = 'book' and link.kind = 'trade' and repair.status <> 'done' then
    if public.quote_needs_landlord(repair) then
      raise exception 'The price is still waiting to be agreed' using errcode = '22023';
    end if;
    visit := (answer ->> 'date')::date;
    if visit is null or visit < today or visit > today + 365 then
      raise exception 'Choose a date from today' using errcode = '22023';
    end if;
    changes := jsonb_build_object('visit_on', visit::text);
    next_status := 'booked';
    said := 'Booked a visit for ' || to_char(visit, 'FMDD FMMonth YYYY') || '.';

  elsif action = 'done' and link.kind = 'trade' and repair.status <> 'done' then
    if public.quote_needs_landlord(repair) then
      raise exception 'The price is still waiting to be agreed' using errcode = '22023';
    end if;
    amount := round((answer ->> 'amount')::numeric, 2);
    if amount is null or amount < 0 or amount > 1000000 then
      raise exception 'Enter the final cost' using errcode = '22023';
    end if;
    changes := jsonb_build_object('cost', amount);
    next_status := 'done';
    said := 'Finished the work. Final cost £' || to_char(amount, 'FM999,999,990.00') || '.';

  elsif action = 'confirm' and link.kind = 'tenant' and repair.status = 'done' then
    if (answer ->> 'yes')::boolean then
      next_status := 'completed';
      said := 'Confirmed that it is fixed.';
    else
      next_status := 'booked';
      said := 'Said that it is not fixed yet.';
    end if;
  else
    raise exception 'That cannot be done now. Reload the page' using errcode = '22023';
  end if;

  if action <> 'message' and words <> '' then
    said := said || ' ' || words;
  end if;
  update public.industry_records
  set data = data || changes, status = coalesce(next_status, status)
  where id = repair.id and (changes <> '{}'::jsonb or next_status is not null);
  insert into public.record_notes (organisation_id, record_id, author_kind, author_name, body, shared_with, link_id)
  values (link.organisation_id, repair.id, link.kind, who, left(said, 2000), array[link.kind], link.id);
exception
  when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
    raise exception 'One of the answers is not valid' using errcode = '22023';
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Who may call what. The helpers are for these functions only.
-- ---------------------------------------------------------------------------
revoke all on function public.portal_link(text) from public, anon, authenticated;
revoke all on function public.portal_repair(public.industry_records, text) from public, anon, authenticated;
revoke all on function public.quote_needs_landlord(public.industry_records) from public, anon, authenticated;
revoke all on function public.create_portal_link(uuid, text, uuid) from public, anon;
grant execute on function public.create_portal_link(uuid, text, uuid) to authenticated;
revoke all on function public.get_portal(text) from public;
grant execute on function public.get_portal(text) to anon, authenticated;
revoke all on function public.portal_act(text, text, uuid, jsonb) from public;
grant execute on function public.portal_act(text, text, uuid, jsonb) to anon, authenticated;

create trigger portal_links_audit after insert or delete on public.portal_links
  for each row execute function public.write_audit_event();
