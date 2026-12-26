"use client";

import type { ComponentProps, ReactNode } from "react";

import { isEmail, normaliseSortCode, normaliseVatNumber } from "@/lib/hr/invoice";
import type { Customer } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

type ButtonProps = ComponentProps<typeof RecordDialog>["buttonProps"];

const VAT_HELP = "Nine digits, with or without GB.";

function checkContact(values: FormValues): string | null {
  if (values.address.length < 5) return "Enter the full address.";
  if (values.email && !isEmail(values.email)) return "Enter a valid email address.";
  if (values.vat_number && !normaliseVatNumber(values.vat_number)) return "That is not a UK VAT number.";
  return null;
}

export function BillingDetailsButton({
  label,
  buttonProps,
}: Readonly<{ label: ReactNode; buttonProps?: ButtonProps }>) {
  const { workspace, data, insert, update } = useHr();
  const profile = data.billing_profiles.at(0);
  const fields: FieldDefinition[] = [
    { name: "business_name", label: "Business name", required: true, wide: true },
    { name: "address", label: "Address", type: "textarea", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "company_number", label: "Company number", help: "Limited companies only." },
    { name: "vat_number", label: "VAT number", help: "Leave empty if you are not VAT registered." },
    { name: "bank_account_name", label: "Bank account name", wide: true },
    { name: "sort_code", label: "Sort code", placeholder: "12-34-56" },
    { name: "account_number", label: "Account number", placeholder: "8 digits" },
    { name: "payment_terms_days", label: "Days to pay", type: "number", min: 0, max: 120, required: true },
    // Numbering is fixed after setup, so two invoices can never share a number.
    ...(profile
      ? []
      : [
          {
            name: "next_invoice_number",
            label: "First invoice number",
            type: "number" as const,
            min: 1,
            max: 99_999_999,
            required: true,
            help: "Continue from your old system if you have one. It cannot be changed later.",
          },
        ]),
    { name: "footer_note", label: "Message at the bottom", wide: true },
  ];

  return (
    <RecordDialog
      label={label}
      title="Your invoice details"
      description="These fill in every new invoice. Invoices you have already issued do not change."
      fields={fields}
      initial={
        profile
          ? { ...profile }
          : {
              business_name: workspace.organisation.legal_name ?? workspace.organisation.name,
              company_number: workspace.organisation.company_number,
              payment_terms_days: 30,
              next_invoice_number: 1,
            }
      }
      buttonProps={buttonProps}
      validate={(values) => {
        const problem = checkContact(values);
        if (problem) return problem;
        if (Boolean(values.sort_code) !== Boolean(values.account_number)) {
          return "Enter both the sort code and account number, or neither.";
        }
        if (values.sort_code && !normaliseSortCode(values.sort_code)) return "A sort code has 6 digits.";
        if (values.account_number && !/^\d{8}$/.test(values.account_number)) return "An account number has 8 digits.";
        return null;
      }}
      onSubmit={async (values) => {
        const details = {
          business_name: values.business_name,
          address: values.address,
          email: values.email,
          phone: values.phone || null,
          company_number: values.company_number || null,
          vat_number: values.vat_number ? normaliseVatNumber(values.vat_number) : null,
          bank_account_name: values.bank_account_name || null,
          sort_code: values.sort_code ? normaliseSortCode(values.sort_code) : null,
          account_number: values.account_number || null,
          payment_terms_days: Number(values.payment_terms_days),
          footer_note: values.footer_note || null,
        };
        const saved = profile
          ? await update("billing_profiles", profile.id, details, "Invoice details saved")
          : await insert(
              "billing_profiles",
              [{ ...details, invoice_prefix: "INV-", next_invoice_number: Number(values.next_invoice_number) }],
              "Invoice details saved",
            );
        return Boolean(saved);
      }}
    />
  );
}

const CUSTOMER_FIELDS: FieldDefinition[] = [
  { name: "name", label: "Customer or company name", required: true, wide: true },
  { name: "contact_name", label: "Contact person" },
  { name: "email", label: "Email for invoices", type: "email" },
  { name: "address", label: "Address", type: "textarea", required: true },
  { name: "vat_number", label: "VAT number", help: VAT_HELP, wide: true },
];

export function CustomerButton({
  label,
  customer,
  buttonProps,
  onSaved,
}: Readonly<{
  label: ReactNode;
  customer?: Customer;
  buttonProps?: ButtonProps;
  onSaved?: (customer: Customer) => void;
}>) {
  const { insert, update } = useHr();
  return (
    <RecordDialog
      label={label}
      title={customer ? `Edit ${customer.name}` : "Add customer"}
      description={customer ? "Invoices already issued keep the old details." : undefined}
      fields={CUSTOMER_FIELDS}
      initial={customer ? { ...customer } : undefined}
      buttonProps={buttonProps}
      validate={(values) => (values.name.length < 2 ? "Enter the customer's name." : checkContact(values))}
      onSubmit={async (values) => {
        const details = {
          name: values.name,
          contact_name: values.contact_name || null,
          email: values.email || null,
          address: values.address,
          vat_number: values.vat_number ? normaliseVatNumber(values.vat_number) : null,
        };
        const saved = customer
          ? await update("customers", customer.id, details, "Customer updated")
          : (await insert("customers", [details], "Customer added"))?.[0];
        if (saved) onSaved?.(saved);
        return Boolean(saved);
      }}
    />
  );
}
