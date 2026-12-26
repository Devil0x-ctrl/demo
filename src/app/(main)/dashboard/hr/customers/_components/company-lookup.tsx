"use client";

import { type FormEvent, useState } from "react";

import { SearchCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { titleCase } from "@/lib/hr/format";

import { callApi } from "../../_components/call-api";
import { useHr } from "../../_components/hr-provider";

interface Company {
  name: string;
  number: string;
  status: string;
  address: string;
}

/** Finds a UK company and adds it as a customer with its registered address. */
export function CompanyLookupButton() {
  const { workspace, data, insert } = useHr();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);

  if (workspace.mode !== "live" || !data.integrations.some((row) => row.kind === "companies_house")) return null;

  const search = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await callApi<{ companies: Company[] }>("/api/hr/company-lookup", "POST", { query });
    setBusy(false);
    setCompanies(result.ok ? result.data.companies : []);
    setMessage(
      result.ok ? (result.data.companies.length === 0 ? "No company found with that name." : null) : result.message,
    );
  };

  const add = async (company: Company) => {
    setBusy(true);
    const saved = await insert(
      "customers",
      [
        {
          name: company.name,
          contact_name: null,
          email: null,
          address: company.address || `Company number ${company.number}`,
          vat_number: null,
        },
      ],
      "Customer added",
    );
    setBusy(false);
    if (saved) setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setCompanies([]);
        setMessage(null);
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <SearchCheck data-icon="inline-start" />
        Find a UK company
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Find a UK company</DialogTitle>
          <DialogDescription>Official names and registered addresses from Companies House.</DialogDescription>
        </DialogHeader>
        <form className="flex gap-2" onSubmit={(event) => void search(event)}>
          <Input
            aria-label="Company name or number"
            placeholder="Company name or number"
            value={query}
            minLength={2}
            maxLength={100}
            required
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit" disabled={busy}>
            Search
          </Button>
        </form>
        {message && <p className="text-sm">{message}</p>}
        <ul className="flex flex-col gap-2">
          {companies.map((company) => (
            <li key={company.number} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-medium break-words">{company.name}</p>
                <p className="text-muted-foreground text-xs">
                  {company.number} · {company.address.replaceAll("\n", ", ")}
                </p>
                {company.status !== "active" && (
                  <Badge variant="destructive">{titleCase(company.status.replaceAll("-", "_"))}</Badge>
                )}
              </div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void add(company)}>
                Add
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
