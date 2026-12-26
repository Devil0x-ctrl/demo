-- Add organisation classification fields for onboarding and workspace tailoring.
alter table public.organisations
  add column if not exists industry text,
  add column if not exists employee_band text;

alter table public.organisations
  add constraint organisations_industry_check
  check (industry is null or industry in (
    'charity',
    'business_consulting',
    'construction',
    'education',
    'healthcare',
    'legal_services'
  ));

alter table public.organisations
  add constraint organisations_employee_band_check
  check (employee_band is null or employee_band in ('1-10', '11-50', '51-250'));
