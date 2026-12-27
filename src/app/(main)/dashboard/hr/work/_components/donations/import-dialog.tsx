"use client";

import { useId, useMemo, useState } from "react";

import { CircleCheck, FileSpreadsheet, Upload } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ImportResult } from "@/lib/hr/donations/merge";
import { type ClaimedBy, PLATFORMS, platformName } from "@/lib/hr/donations/platforms";
import {
  type Cell,
  COLUMN_KEYS,
  COLUMNS,
  type ColumnKey,
  findHeadingRow,
  guessMapping,
  type Mapping,
  parseCsv,
  readDonations,
} from "@/lib/hr/donations/read";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import { num, text } from "@/lib/hr/work/helpers";

import { useHr } from "../../../_components/hr-provider";
import { readSpreadsheet, SAMPLE_FILE } from "./read-file";

interface OpenFile {
  name: string;
  headings: string[];
  rows: Cell[][];
  /** The file's own number for the first donation, for messages. */
  firstRow: number;
}

/** The columns most people need to check. The rest are matched quietly and can be opened. */
const MAIN: ColumnKey[] = ["amount", "date", "name", "giftAid"];

export function ClaimChoice({
  value,
  onChange,
}: Readonly<{ value: ClaimedBy | null; onChange: (value: ClaimedBy) => void }>) {
  return (
    <Field>
      <FieldLabel>Who claims the Gift Aid on these?</FieldLabel>
      <ToggleGroup
        aria-label="Who claims the Gift Aid on these?"
        variant="outline"
        value={value ? [value] : []}
        onValueChange={(chosen) => chosen[0] && onChange(chosen[0] as ClaimedBy)}
      >
        <ToggleGroupItem value="us">We do</ToggleGroupItem>
        <ToggleGroupItem value="platform">The platform does</ToggleGroupItem>
      </ToggleGroup>
      <FieldDescription>
        JustGiving and some others can claim it for you. If they do, it is kept out of your own claim so it is never
        claimed twice.
      </FieldDescription>
    </Field>
  );
}

function openRows(name: string, rows: Cell[][]): { file: OpenFile; mapping: Mapping } {
  const start = findHeadingRow(rows);
  const headings = rows[start].map((cell, index) => String(cell ?? "").trim() || `Column ${index + 1}`);
  return {
    file: { name, headings, rows: rows.slice(start + 1), firstRow: start + 2 },
    mapping: guessMapping(headings),
  };
}

function ImportSteps({ onClose }: Readonly<{ onClose: () => void }>) {
  const id = useId();
  const { workspace, donations: actions } = useHr();
  const [platform, setPlatform] = useState("");
  const [claimedBy, setClaimedBy] = useState<ClaimedBy | null>(null);
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const read = useMemo(
    () =>
      file && mapping.amount !== undefined && mapping.date !== undefined
        ? readDonations(file.rows, mapping, {
            platform: platform || "other",
            claimedBy: claimedBy ?? "us",
            today: todayKey(),
            firstRow: file.firstRow,
          })
        : null,
    [file, mapping, platform, claimedBy],
  );
  const hasGiftAid = read?.donations.some((row) => row.data.gift_aid === "yes") ?? false;
  const reasons = Object.entries(Object.groupBy(read?.skipped ?? [], (row) => row.reason));
  const canSave = Boolean(read && read.donations.length > 0 && platform && (claimedBy ?? !hasGiftAid));

  const start = (name: string, rows: Cell[][]) => {
    const opened = openRows(name, rows);
    setFile(opened.file);
    setMapping(opened.mapping);
    setShowAll(opened.mapping.amount === undefined || opened.mapping.date === undefined);
  };
  const choose = async (chosen: File | undefined) => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      start(chosen.name, await readSpreadsheet(chosen));
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "This file could not be read.");
    }
    setBusy(false);
  };
  const save = async () => {
    if (!read) return;
    setBusy(true);
    const saved = await actions.save(read.donations);
    setBusy(false);
    if (saved) setResult(saved);
  };

  if (result) {
    const lines = [
      [result.added, "new"],
      [result.updated, "changed because money was given back or a better record arrived"],
      [result.repeated, "already here, so not added again"],
      [result.refused, "could not be saved"],
    ] as const;
    return (
      <>
        <Alert>
          <CircleCheck />
          <AlertTitle>{result.added === 1 ? "1 donation added" : `${result.added} donations added`}</AlertTitle>
          <AlertDescription>
            <ul>
              {lines
                .filter(([count]) => count > 0)
                .map(([count, label]) => (
                  <li key={label}>
                    {count} {label}
                  </li>
                ))}
            </ul>
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </>
    );
  }

  const keys = showAll ? COLUMN_KEYS : MAIN.filter((key) => key !== "name" || mapping.first === undefined);
  return (
    <>
      <div className="-mx-1 flex max-h-[65dvh] min-w-0 flex-col gap-4 overflow-y-auto px-1">
        <Field>
          <FieldLabel htmlFor={`${id}-platform`}>Where is the file from?</FieldLabel>
          <NativeSelect id={`${id}-platform`} value={platform} onChange={(event) => setPlatform(event.target.value)}>
            <NativeSelectOption value="">Choose</NativeSelectOption>
            {PLATFORMS.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {platform && <FieldDescription>{PLATFORMS.find((option) => option.id === platform)?.file}</FieldDescription>}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-file`}>Your file</FieldLabel>
          <Input
            id={`${id}-file`}
            type="file"
            accept=".csv,.xlsx,.txt,.tsv"
            disabled={busy}
            onChange={(event) => void choose(event.target.files?.[0])}
          />
          <FieldDescription>
            CSV or Excel. It is read on your device, and only the donations are saved.
          </FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        {!file && workspace.mode === "demo" && (
          <Button
            variant="outline"
            className="w-fit"
            onClick={() => {
              setPlatform("justgiving");
              setClaimedBy("us");
              start("Sample file", parseCsv(SAMPLE_FILE));
            }}
          >
            <FileSpreadsheet data-icon="inline-start" />
            Try a sample file
          </Button>
        )}

        {file && (
          <>
            <section aria-label="Columns" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">Check we read it right</h3>
                <Button size="sm" variant="ghost" onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Show fewer" : "Show every column"}
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {keys.map((key) => (
                  <Field key={key}>
                    <FieldLabel htmlFor={`${id}-${key}`}>{COLUMNS[key].label}</FieldLabel>
                    <NativeSelect
                      id={`${id}-${key}`}
                      value={mapping[key] ?? ""}
                      onChange={(event) =>
                        setMapping({
                          ...mapping,
                          [key]: event.target.value === "" ? undefined : Number(event.target.value),
                        })
                      }
                    >
                      <NativeSelectOption value="">Not in this file</NativeSelectOption>
                      {file.headings.map((heading, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: two columns can share a heading
                        <NativeSelectOption key={index} value={index}>
                          {heading}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                ))}
              </div>
            </section>
            {read ? (
              <>
                {hasGiftAid && <ClaimChoice value={claimedBy} onChange={setClaimedBy} />}
                <section aria-label="Preview" className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                  <p className="font-medium">
                    {read.donations.length} {read.donations.length === 1 ? "donation" : "donations"},{" "}
                    {formatMoney(read.donations.reduce((sum, row) => sum + num(row.data.amount), 0))}
                  </p>
                  <ul className="flex flex-col gap-1">
                    {read.donations.slice(0, 4).map((row) => (
                      <li key={row.external_ref} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">
                          {row.title}
                          <span className="text-muted-foreground"> · {formatDate(text(row.data.received_on))}</span>
                        </span>
                        <span className="tabular-nums">{formatMoney(num(row.data.amount))}</span>
                      </li>
                    ))}
                  </ul>
                  {reasons.length > 0 && (
                    <div className="text-muted-foreground">
                      <p>{read.skipped.length} left out:</p>
                      <ul className="list-disc pl-5">
                        {reasons.map(([reason, rows = []]) => (
                          <li key={reason}>
                            {reason}: row{" "}
                            {rows
                              .slice(0, 5)
                              .map((row) => row.row)
                              .join(", ")}
                            {rows.length > 5 && ` and ${rows.length - 5} more`}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              </>
            ) : (
              <FieldError>Choose which columns hold the amount and the date.</FieldError>
            )}
          </>
        )}
      </div>
      <DialogFooter>
        <Button disabled={!canSave || busy} onClick={() => void save()}>
          {busy && <Spinner data-icon="inline-start" />}
          {read && platform ? `Add from ${platformName(platform)}` : "Add donations"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ImportButton() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Upload data-icon="inline-start" />
        Import a file
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import donations</DialogTitle>
          <DialogDescription>Import the same file twice and nothing is counted twice.</DialogDescription>
        </DialogHeader>
        {open && <ImportSteps onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
