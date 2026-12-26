-- Talent, learning, HR help desk, spending and anonymous staff surveys.

-- ---------------------------------------------------------------------------
-- 1. People records. Who can see a record depends on what kind it is.
-- ---------------------------------------------------------------------------
create table public.people_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  module text not null check (module in (
    'reviews', 'check_ins', 'feedback', 'talent_reviews', 'succession', 'development', 'skills',
    'training_courses', 'training', 'opportunities', 'help_cases', 'articles', 'assets', 'contractors',
    'job_openings', 'interviews', 'shift_offers', 'recognition', 'reward_statements', 'journeys', 'planned_roles'
  )),
  title text not null check (length(trim(title)) between 1 and 200),
  status text not null check (status ~ '^[a-z][a-z_]{1,39}$'),
  employee_id uuid,
  parent_id uuid,
  data jsonb not null default '{}'::jsonb check (public.valid_record_data(data)),
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id),
  unique (organisation_id, id),
  foreign key (organisation_id, employee_id) references public.employees(organisation_id, id) on delete cascade,
  foreign key (organisation_id, parent_id) references public.people_records(organisation_id, id)
);
create index people_records_org_module_idx on public.people_records (organisation_id, module, status);
create index people_records_employee_idx on public.people_records (organisation_id, employee_id);
alter table public.people_records enable row level security;

create or replace function public.can_manage_hr(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org, array['owner','admin','hr_manager']::public.org_role[]);
$$;
revoke all on function public.can_manage_hr(uuid) from public, anon;
grant execute on function public.can_manage_hr(uuid) to authenticated;

create policy "HR can manage people records" on public.people_records
  for all to authenticated
  using (public.can_manage_hr(organisation_id)) with check (public.can_manage_hr(organisation_id));

-- Help desk cases, journeys and succession are left out: a case can be a complaint about the manager.
create policy "Managers can manage records about their team" on public.people_records
  for all to authenticated
  using (
    module in ('reviews', 'check_ins', 'feedback', 'development', 'skills', 'training', 'assets', 'shift_offers', 'recognition')
    and employee_id is not null and public.can_review_employee(organisation_id, employee_id)
  )
  with check (
    module in ('reviews', 'check_ins', 'feedback', 'development', 'skills', 'training', 'assets', 'shift_offers', 'recognition')
    and employee_id is not null and public.can_review_employee(organisation_id, employee_id)
  );

create policy "Everyone can read what is published" on public.people_records
  for select to authenticated
  using (
    public.is_org_member(organisation_id)
    and (module, status) in (
      ('training_courses', 'available'), ('articles', 'published'), ('opportunities', 'open'), ('recognition', 'shared')
    )
  );

create policy "People can read their own shared records" on public.people_records
  for select to authenticated
  using (
    public.is_own_employee(organisation_id, employee_id)
    and (
      module in ('check_ins', 'development', 'skills', 'training', 'help_cases', 'assets', 'shift_offers')
      or (module in ('reviews', 'feedback', 'reward_statements') and status in ('shared', 'signed'))
    )
  );

create policy "People can add their own requests" on public.people_records
  for insert to authenticated
  with check (
    public.is_own_employee(organisation_id, employee_id)
    and (module, status) in (
      ('help_cases', 'new'), ('skills', 'claimed'), ('development', 'planned'), ('shift_offers', 'offered')
    )
  );

create policy "People can update their own plans" on public.people_records
  for update to authenticated
  using (
    public.is_own_employee(organisation_id, employee_id)
    and (module = 'development' or (module = 'skills' and status = 'claimed'))
  )
  with check (
    public.is_own_employee(organisation_id, employee_id)
    and (module = 'development' or (module = 'skills' and status = 'claimed'))
  );

-- ---------------------------------------------------------------------------
-- 2. Finance records
-- ---------------------------------------------------------------------------
create table public.finance_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  module text not null check (module in ('suppliers', 'bills', 'purchase_requests', 'budgets', 'fixed_assets', 'contracts')),
  title text not null check (length(trim(title)) between 1 and 200),
  status text not null check (status ~ '^[a-z][a-z_]{1,39}$'),
  parent_id uuid,
  data jsonb not null default '{}'::jsonb check (public.valid_record_data(data)),
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id),
  unique (organisation_id, id),
  foreign key (organisation_id, parent_id) references public.finance_records(organisation_id, id)
);
create index finance_records_org_module_idx on public.finance_records (organisation_id, module, status);
alter table public.finance_records enable row level security;
create policy "Finance roles can manage finance records" on public.finance_records
  for all to authenticated
  using (public.can_manage_finance(organisation_id)) with check (public.can_manage_finance(organisation_id));

-- ---------------------------------------------------------------------------
-- 3. Staff surveys. Answers are never linked to a person, and nobody can read them one by one.
-- ---------------------------------------------------------------------------
create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  questions jsonb not null check (public.valid_text_list(questions) and jsonb_array_length(questions) between 1 and 20),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  closes_on date not null,
  created_at timestamptz not null default now(),
  unique (organisation_id, id)
);
create table public.survey_participation (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  survey_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  unique (survey_id, user_id),
  foreign key (organisation_id, survey_id) references public.surveys(organisation_id, id) on delete cascade
);
-- No person, date or order is kept here, so an answer cannot be matched to who took part.
create table public.survey_answers (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  scores integer[] not null,
  comment text check (length(comment) <= 1000)
);
create index survey_answers_survey_idx on public.survey_answers (survey_id);
alter table public.surveys enable row level security;
alter table public.survey_participation enable row level security;
alter table public.survey_answers enable row level security;

create policy "HR can read surveys, everyone can read open ones" on public.surveys
  for select to authenticated
  using (public.can_manage_hr(organisation_id) or (status = 'open' and public.is_org_member(organisation_id)));
create policy "HR can write surveys" on public.surveys
  for insert to authenticated with check (public.can_manage_hr(organisation_id) and status = 'draft');
create policy "HR can edit draft surveys" on public.surveys
  for update to authenticated
  using (public.can_manage_hr(organisation_id) and status = 'draft')
  with check (public.can_manage_hr(organisation_id) and status = 'draft');
create policy "HR can delete surveys that are not running" on public.surveys
  for delete to authenticated using (public.can_manage_hr(organisation_id) and status <> 'open');
create policy "People can see which surveys they answered" on public.survey_participation
  for select to authenticated using (user_id = (select auth.uid()) and public.is_org_member(organisation_id));

create or replace function public.set_survey_status(target_survey uuid, new_status text)
returns public.surveys
language plpgsql
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
begin
  select * into survey from public.surveys where id = target_survey for update;
  if not found or not public.can_manage_hr(survey.organisation_id) then
    raise exception 'Survey not found' using errcode = '42501';
  end if;
  if not coalesce((survey.status = 'draft' and new_status = 'open') or (survey.status = 'open' and new_status = 'closed'), false) then
    raise exception 'A survey can only be opened once, then closed' using errcode = '22023';
  end if;
  if new_status = 'open' and survey.closes_on < current_date then
    raise exception 'Choose a closing date in the future' using errcode = '22023';
  end if;
  update public.surveys set status = new_status where id = survey.id returning * into survey;
  return survey;
end;
$$;

create or replace function public.submit_survey(target_survey uuid, scores integer[], comment text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
begin
  select * into survey from public.surveys where id = target_survey;
  if not found or not public.is_org_member(survey.organisation_id) then
    raise exception 'Survey not found' using errcode = '42501';
  end if;
  if survey.status <> 'open' or survey.closes_on < (now() at time zone 'Europe/London')::date then
    raise exception 'This survey has closed' using errcode = '22023';
  end if;
  if scores is null or array_ndims(scores) is distinct from 1
    or cardinality(scores) <> jsonb_array_length(survey.questions)
    or exists (select 1 from unnest(scores) s where s is null or s not between 0 and 10) then
    raise exception 'Give every question a score from 0 to 10' using errcode = '22023';
  end if;
  if length(comment) > 1000 then
    raise exception 'Keep the comment under 1,000 characters' using errcode = '22023';
  end if;
  insert into public.survey_participation (organisation_id, survey_id, user_id)
  values (survey.organisation_id, survey.id, auth.uid())
  on conflict do nothing;
  if not found then
    raise exception 'You have already answered this survey' using errcode = '22023';
  end if;
  insert into public.survey_answers (survey_id, scores, comment)
  values (survey.id, submit_survey.scores, nullif(trim(submit_survey.comment), ''));
end;
$$;

-- Results appear only after closing, and only with five or more answers.
create or replace function public.survey_results(target_survey uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
  answered integer;
begin
  select * into survey from public.surveys where id = target_survey;
  if not found or not public.can_manage_hr(survey.organisation_id) then
    raise exception 'Survey not found' using errcode = '42501';
  end if;
  select count(*) into answered from public.survey_answers a where a.survey_id = survey.id;
  if survey.status <> 'closed' or answered < 5 then
    return jsonb_build_object('answered', answered, 'averages', null, 'enps', null, 'comments', null);
  end if;
  return jsonb_build_object(
    'answered', answered,
    'averages', (
      select jsonb_agg(q.average order by q.position)
      from (
        select s.position, round(avg(s.score), 1) as average
        from public.survey_answers a, unnest(a.scores) with ordinality as s(score, position)
        where a.survey_id = survey.id group by s.position
      ) q
    ),
    'enps', (
      select round(100.0 * (count(*) filter (where a.scores[1] >= 9) - count(*) filter (where a.scores[1] <= 6)) / count(*))
      from public.survey_answers a where a.survey_id = survey.id
    ),
    'comments', coalesce((
      select jsonb_agg(a.comment order by md5(a.comment))
      from public.survey_answers a where a.survey_id = survey.id and a.comment is not null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.set_survey_status(uuid, text) from public, anon;
revoke all on function public.submit_survey(uuid, integer[], text) from public, anon;
revoke all on function public.survey_results(uuid) from public, anon;
grant execute on function public.set_survey_status(uuid, text) to authenticated;
grant execute on function public.submit_survey(uuid, integer[], text) to authenticated;
grant execute on function public.survey_results(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. API access
-- ---------------------------------------------------------------------------
revoke all on public.people_records, public.finance_records, public.surveys, public.survey_participation, public.survey_answers
  from anon, authenticated;
grant select, delete on public.people_records, public.finance_records to authenticated;
grant insert (organisation_id, module, title, status, employee_id, parent_id, data) on public.people_records to authenticated;
grant update (title, status, employee_id, parent_id, data) on public.people_records to authenticated;
grant insert (organisation_id, module, title, status, parent_id, data) on public.finance_records to authenticated;
grant update (title, status, parent_id, data) on public.finance_records to authenticated;
grant select, delete on public.surveys to authenticated;
grant insert (organisation_id, title, questions, closes_on, status) on public.surveys to authenticated;
grant update (title, questions, closes_on) on public.surveys to authenticated;
grant select on public.survey_participation to authenticated;

create trigger people_records_audit after insert or update or delete on public.people_records
  for each row execute function public.write_audit_event();
create trigger finance_records_audit after insert or update or delete on public.finance_records
  for each row execute function public.write_audit_event();
create trigger surveys_audit after insert or update or delete on public.surveys
  for each row execute function public.write_audit_event();
