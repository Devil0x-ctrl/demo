"use client";

import { useId, useState } from "react";

import { Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import { type BankLine, readBankFile } from "@/lib/hr/lettings/bank-file";
import { rentAccounts } from "@/lib/hr/lettings/money";

import { useHr } from "../../_components/hr-provider";
import { readSpreadsheet } from "../../work/_components/donations/read-file";
import { useClientMoney } from "./use-client-money";

const SKIP = "";

/** Reads a bank statement in the browser and suggests which tenancy each payment belongs to. */
export function BankImport() {
  const { data } = useHr();
  const { recordRent } = useClientMoney();
  const [isOpen, setIsOpen] = useState(false);
  const [lines, setLines] = useState<BankLine[] | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const id = useId();
  const today = todayKey();
  const accounts = rentAccounts(data.industry_records, today).sort((a, b) =>
    a.tenancy.title.localeCompare(b.tenancy.title),
  );
  const chosen = (lines ?? []).filter((line) => !line.isKnown && choices[line.id]);
  const total = chosen.reduce((sum, line) => sum + line.amount, 0);

  const close = () => {
    setIsOpen(false);
    setLines(null);
    setError(null);
  };
  const read = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const found = readBankFile(await readSpreadsheet(file), data.industry_records, today);
      if (found.length === 0) throw new Error("No money coming in was found in this file.");
      setLines(found);
      setChoices(Object.fromEntries(found.map((line) => [line.id, line.match?.tenancy.id ?? SKIP])));
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "This file could not be read.");
    }
  };
  const save = async () => {
    setIsBusy(true);
    const saved = await recordRent(
      chosen.flatMap((line) => {
        const account = accounts.find(({ tenancy }) => tenancy.id === choices[line.id]);
        return account
          ? [
              {
                tenancy: account.tenancy,
                date: line.date,
                amount: line.amount,
                reference: line.description,
                bankRef: line.id,
              },
            ]
          : [];
      }),
      `${chosen.length} ${chosen.length === 1 ? "payment" : "payments"} recorded`,
    );
    setIsBusy(false);
    if (saved) close();
  };

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <Upload data-icon="inline-start" />
        Read a bank file
      </Button>
      <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
          <DialogHeader className="pr-8">
            <DialogTitle>Read a bank file</DialogTitle>
            <DialogDescription>
              Download your client account statement as CSV or Excel. It is read on this computer and never uploaded.
            </DialogDescription>
          </DialogHeader>
          <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-1">
            <Field>
              <FieldLabel htmlFor={id}>Statement</FieldLabel>
              <Input
                id={id}
                type="file"
                accept=".csv,.xlsx"
                onChange={(event) => {
                  void read(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <FieldDescription>
                Only money coming in is used. You check every match before it is saved.
              </FieldDescription>
            </Field>
            {error && <FieldError>{error}</FieldError>}
            {lines && (
              <ul className="flex flex-col">
                {lines.map((line) => (
                  <li
                    key={line.id}
                    className="grid items-center gap-x-4 gap-y-2 border-b py-3 sm:grid-cols-[1fr_auto_14rem]"
                  >
                    <span className="min-w-0 text-sm">
                      <span className="block break-words">{line.description || "No description"}</span>
                      <span className="text-muted-foreground text-xs">
                        {formatDate(line.date)}. {line.isKnown ? "Already recorded" : line.reason}
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{formatMoney(line.amount)}</span>
                    <NativeSelect
                      className="w-full"
                      aria-label={`Tenancy for ${formatMoney(line.amount)} on ${formatDate(line.date)}`}
                      disabled={line.isKnown}
                      value={line.isKnown ? SKIP : (choices[line.id] ?? SKIP)}
                      onChange={(event) => setChoices({ ...choices, [line.id]: event.target.value })}
                    >
                      <NativeSelectOption value={SKIP}>
                        {line.isKnown ? "Already recorded" : "Not rent"}
                      </NativeSelectOption>
                      {accounts.map(({ tenancy }) => (
                        <NativeSelectOption key={tenancy.id} value={tenancy.id}>
                          {tenancy.title}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <DialogFooter className="flex-row flex-wrap items-center justify-end">
            {lines && (
              <p className="text-muted-foreground mr-auto text-sm tabular-nums">
                {chosen.length} chosen, {formatMoney(total)}
              </p>
            )}
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button disabled={isBusy || chosen.length === 0} onClick={() => void save()}>
              Record as rent
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
