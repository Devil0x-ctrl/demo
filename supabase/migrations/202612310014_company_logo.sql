-- The company's logo, shown on its invoices. Kept as a small picture inside the billing details.
-- Only real PNG and JPEG pictures fit the check, so nothing that could run code can be stored.
alter table public.billing_profiles
  add column logo text check (
    length(logo) <= 200000
    and logo ~ '^data:image/(png;base64,iVBORw0KGgo|jpeg;base64,/9j/)[A-Za-z0-9+/]+={0,2}$'
  );
grant update (logo) on public.billing_profiles to authenticated;

-- The customer's page shows the same logo.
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
    'amount_paid', i.amount_paid, 'seller', i.seller, 'buyer', i.buyer,
    'logo', (select b.logo from public.billing_profiles b where b.organisation_id = i.organisation_id)
  )
  from public.invoices i
  where token ~ '^[0-9a-f]{64}$' and i.public_token = token and i.status <> 'draft';
$$;
