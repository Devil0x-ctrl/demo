-- Proves that nobody in one company can see or change another company's records.
--
-- Run on a THROWAWAY copy of the database, never the real one: it removes the value checks and fills every table.
--   psql "$COPY_URL" -f supabase/tests/company_isolation.sql
--
-- It signs in as every role in company A, as someone with no company, and as a visitor who has not logged in. Each one
-- tries to read, change, delete and add records in company B, to move a record there, and to call every function with
-- company B's ids. New tables and functions are picked up by themselves. Any leak stops it with an error.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
create schema isolation;
create table isolation.targets (tbl text primary key, spot tid not null, id uuid, example jsonb not null);
create table isolation.leaks (who text, what text);
create table isolation.counts (kind text, n bigint);
grant usage on schema isolation to public;
grant select on isolation.targets to public;

do $fill$
declare
  orgs uuid[] := array['aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002'];
  o integer; r text; t record; c record; names text; vals text; v text; person uuid;
begin
  for t in select conrelid::regclass as tbl, conname from pg_constraint
    where contype = 'c' and connamespace = 'public'::regnamespace loop
    execute format('alter table %s drop constraint %I', t.tbl, t.conname);
  end loop;
  -- Skips triggers and links between tables, so one made-up row fits every table.
  set local session_replication_role = replica;
  for o in 1..2 loop
    for r in select unnest(enum_range(null::public.org_role))::text loop
      insert into auth.users (id, email, email_confirmed_at)
        values (gen_random_uuid(), r || o || '@isolation.test', now()) returning id into person;
      insert into public.organisation_memberships (organisation_id, user_id, role) values (orgs[o], person, r::public.org_role);
      insert into public.employees (organisation_id, linked_user_id, employee_number, first_name, last_name, start_date, job_title)
        values (orgs[o], person, r, 'Secret', 'Person', '2026-01-01', 'Job');
      insert into public.profiles (id) values (person) on conflict do nothing;
    end loop;
    insert into public.organisations (id, name, created_by) values (orgs[o], 'Company ' || o, person);
  end loop;
  insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), 'stranger@isolation.test', now());

  for t in select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
      and relname not in ('organisations', 'organisation_memberships', 'employees', 'profiles', 'approved_company_owners') loop
    for o in 1..2 loop
      -- Some columns fill themselves in with whoever is signed in.
      perform set_config('request.jwt.claims', (select json_build_object('sub', id)::text from auth.users
        where email = 'owner' || o || '@isolation.test'), true);
      names := ''; vals := '';
      for c in select a.attname, a.attnotnull, a.atthasdef, format_type(a.atttypid, null) as kind, ty.typtype, a.atttypid
        from pg_attribute a join pg_type ty on ty.oid = a.atttypid
        where a.attrelid = ('public.' || quote_ident(t.relname))::regclass and a.attnum > 0 and not a.attisdropped
          and a.attgenerated = '' and a.attidentity = '' loop
        v := case
          when c.attname = 'organisation_id' then quote_literal(orgs[o])
          when c.attname = 'user_id' then format('(select id from auth.users where email = %L)', 'owner' || o || '@isolation.test')
          when c.attname = 'employee_id' then format('(select id from public.employees where organisation_id = %L limit 1)', orgs[o])
          when not c.attnotnull or c.atthasdef then null
          when c.typtype = 'e' then format('(select enumlabel from pg_enum where enumtypid = %s order by enumsortorder limit 1)::%s', c.atttypid, c.kind)
          when c.kind = 'uuid' then 'gen_random_uuid()'
          when c.kind = 'jsonb' then '''[]'''
          when c.kind like '%[]' then '''{}'''
          when c.kind in ('date', 'timestamp with time zone') then 'now()'
          when c.kind in ('integer', 'bigint', 'numeric', 'smallint') then '1'
          when c.kind = 'boolean' then 'true'
          else quote_literal('made-up-' || t.relname || o) end;
        if v is not null then
          names := names || ', ' || quote_ident(c.attname); vals := vals || ', ' || v;
        end if;
      end loop;
      execute format('insert into public.%I (%s) values (%s)', t.relname, substr(names, 3), substr(vals, 3));
    end loop;
  end loop;
end;
$fill$;

-- Published and shared kinds of record, which more people may open, are the most likely to leak.
update public.policies set status = 'published';
update public.surveys set status = 'open';
update public.shifts set status = 'published';

do $targets$
declare t record; has_org boolean; has_id boolean; spot tid; j jsonb; pick text;
begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' loop
    select bool_or(attname = 'organisation_id'), bool_or(attname = 'id' and atttypid = 'uuid'::regtype) into has_org, has_id
      from pg_attribute where attrelid = ('public.' || quote_ident(t.relname))::regclass and not attisdropped;
    pick := case
      when t.relname = 'organisations' then 'where id = ''bbbbbbbb-0000-4000-8000-000000000002'''
      when t.relname = 'profiles' then 'where id = (select id from auth.users where email = ''owner2@isolation.test'')'
      when has_org then 'where organisation_id = ''bbbbbbbb-0000-4000-8000-000000000002'''
      else 'order by ctid desc' end;
    execute format('select ctid, to_jsonb(x) from public.%I x %s limit 1', t.relname, pick) into spot, j;
    if spot is null then
      if t.relname = 'approved_company_owners' then continue; end if;
      raise exception 'Nothing was made for %', t.relname;
    end if;
    insert into isolation.targets values (t.relname, spot, case when has_id then (j ->> 'id')::uuid end, j);
  end loop;
end;
$targets$;

create function isolation.attack(who text, login uuid, pg_role text) returns void language plpgsql as $attack$
declare
  t isolation.targets; f record; n bigint; state text; args text; answer text; a record;
  found text[] := '{}'; tried bigint := 0; calls bigint := 0;
  other constant text := '''bbbbbbbb-0000-4000-8000-000000000002''';
  mine constant text := '''aaaaaaaa-0000-4000-8000-000000000001''';
  cols text; has_org boolean;
begin
  perform set_config('request.jwt.claims', case when login is null then '' else json_build_object('sub', login, 'role', pg_role)::text end, true);
  for t in select * from isolation.targets loop
    select string_agg(quote_ident(attname), ', '), bool_or(attname = 'organisation_id') into cols, has_org
      from pg_attribute where attrelid = ('public.' || quote_ident(t.tbl))::regclass
        and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = '';
    -- Read
    begin
      execute 'set local role ' || pg_role;
      execute format('select count(*) from public.%I where ctid = %L', t.tbl, t.spot) into n;
      reset role;
      if n > 0 then found := found || ('read ' || t.tbl); end if;
    exception when others then reset role; end;
    -- Change, delete, add, and move one of their own across. Each is undone straight away.
    for a in select * from (values
      ('change', format('update public.%I set %I = %I where ctid = %L', t.tbl, split_part(cols, ', ', 1), split_part(cols, ', ', 1), t.spot)),
      ('delete', format('delete from public.%I where ctid = %L', t.tbl, t.spot)),
      ('add to', format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, %3$L)', t.tbl, cols,
        case when t.id is null or t.tbl in ('organisations', 'profiles') then t.example else jsonb_set(t.example, '{id}', to_jsonb(gen_random_uuid())) end)),
      ('move into', case when has_org then format('update public.%I set organisation_id = %s where organisation_id = %s', t.tbl, other, mine) end)
    ) as x(kind, command) where command is not null loop
      tried := tried + 1;
      n := 0;
      begin
        execute 'set local role ' || pg_role;
        execute a.command;
        get diagnostics n = row_count;
        raise exception 'undo' using errcode = 'P0099';
      exception when others then
        state := sqlstate;
        reset role;
        -- A clash or a broken link means the row got past the security rules, so that counts as a leak as well.
        if (state = 'P0099' and n > 0) or state in ('23505', '23503', '23502', '23514') then
          found := found || (a.kind || ' ' || t.tbl || ' (' || state || ')');
        end if;
      end;
    end loop;
    tried := tried + 1;
  end loop;

  for f in select p.oid, p.proname, p.proargnames, p.proargtypes, p.pronargs, p.proretset from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
      and has_function_privilege(pg_role, p.oid, 'execute') and p.pronargs > 0
      and exists (select 1 from unnest(p.proargnames[1:p.pronargs]) g where g like 'target%') loop
    select string_agg(case
      when g.name = 'target_org' then other || '::uuid'
      when g.name like 'target_records' then 'array[(select id from isolation.targets where tbl = ''industry_records'')]'
      when g.name like 'target%' and g.kind = 'uuid'::regtype then coalesce(
        (select quote_literal(x.id) || '::uuid' from isolation.targets x
          where x.tbl = case g.name
            when 'target_activity' then 'ai_activity' when 'target_connection' then 'ai_connections'
            when 'target_employee' then 'employees' when 'target_invoice' then 'invoices'
            when 'target_proposal' then 'proposals' when 'target_survey' then 'surveys'
            when 'target_action' then 'agent_actions'
            when 'target_record' then 'invoices' else 'industry_records' end), 'gen_random_uuid()')
      when g.name = 'target' then (select quote_literal(id) from isolation.targets where tbl = 'customers') || '::uuid'
      when g.name = 'target_kind' then '''stripe''' when g.name = 'target_helper' then '''legal'''
      when g.name = 'target_agent' then '''invoices''' when g.name = 'target_provider' then '''anthropic'''
      when g.name = 'feed_kind' then '''mine''' when g.name = 'link_kind' then '''landlord'''
      when g.kind = 'public.org_role[]'::regtype then 'enum_range(null::public.org_role)'
      when g.kind in ('integer'::regtype, 'numeric'::regtype) then '1'
      when g.kind = 'boolean'::regtype then 'true'
      when g.kind = 'jsonb'::regtype then '''[]''::jsonb'
      when g.kind = 'integer[]'::regtype then 'array[5]'
      when g.kind = 'uuid'::regtype then 'gen_random_uuid()'
      else 'null' end, ', ' order by g.place) into args
    from (select u.name, p.proargtypes[u.place - 1]::regtype as kind, u.place
      from pg_proc p, unnest(p.proargnames[1:p.pronargs]) with ordinality u(name, place) where p.oid = f.oid) g;
    calls := calls + 1;
    answer := null;
    begin
      execute 'set local role ' || pg_role;
      if f.proretset then execute format('select count(*) from public.%I(%s)', f.proname, args) into answer;
      else execute format('select public.%I(%s)::text', f.proname, args) into answer; end if;
      raise exception 'undo' using errcode = 'P0099';
    exception when others then
      state := sqlstate;
      reset role;
      if state = 'P0099' and coalesce(answer, '') not in ('', '0', 'f', 'false', '{}', '[]') then
        found := found || ('call ' || f.proname || ' -> ' || left(answer, 80));
      end if;
    end;
  end loop;

  insert into isolation.leaks select who, unnest(found);
  insert into isolation.counts values ('record attempts', tried), ('function calls', calls);
end;
$attack$;

select isolation.attack(split_part(u.email, '@', 1), u.id, 'authenticated') from auth.users u
  where u.email like '%1@isolation.test' or u.email like 'stranger@%';
select isolation.attack('visitor', null, 'anon');

-- The test itself must work: company A's owner has to be able to read company A.
do $sanity$
declare n integer; me uuid := (select id from auth.users where email = 'owner1@isolation.test');
begin
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.employees;
  reset role;
  if n <> 8 then raise exception 'The test is broken: the owner sees % of their own 8 staff', n; end if;
end;
$sanity$;

select kind, sum(n) as tried from isolation.counts group by kind order by kind;
select * from isolation.leaks order by what, who;
do $result$
begin
  if exists (select 1 from isolation.leaks) then raise exception 'LEAK FOUND: see the list above'; end if;
  raise notice 'PASSED: no company could see or change another company''s records';
end;
$result$;
