-- New roles need their own file: Postgres cannot use a new role in the same step that creates it.
alter type public.org_role add value if not exists 'legal';
alter type public.org_role add value if not exists 'it';
