-- How a company's invoices look: one of four designs, and a colour. Empty means the plain black and white one.
alter table public.billing_profiles
  add column invoice_design text check (invoice_design in ('simple', 'trade', 'pay_first', 'formal')),
  add column invoice_colour text check (invoice_colour ~ '^#[0-9a-f]{6}$');
grant update (invoice_design, invoice_colour) on public.billing_profiles to authenticated;

-- The customer's page uses the same design.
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
    'logo', b.logo, 'design', b.invoice_design, 'colour', b.invoice_colour
  )
  from public.invoices i
  left join public.billing_profiles b on b.organisation_id = i.organisation_id
  where token ~ '^[0-9a-f]{64}$' and i.public_token = token and i.status <> 'draft';
$$;
