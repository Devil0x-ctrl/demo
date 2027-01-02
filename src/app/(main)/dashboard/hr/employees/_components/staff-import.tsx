"use client";

import { useId, useMemo, useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { CircleCheck, Download, FileSpreadsheet, Upload } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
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
import type { Cell } from "@/lib/hr/donations/read";
import { downloadCsv, formatDate, todayKey } from "@/lib/hr/format";
import {
  findStaffHeadings,
  guessStaffMapping,
  hasNeeded,
  matchManagers,
  readStaff,
  STAFF_COLUMN_KEYS,
  STAFF_COLUMNS,
  STAFF_TEMPLATE,
  type StaffColumn,
  type StaffMapping,
} from "@/lib/hr/staff-import";

import { useHr } from "../../_components/hr-provider";
import { readSpreadsheet } from "../../work/_components/donations/read-file";

interface OpenFile {
  name: string;
  headings: string[];
  rows: Cell[][];
  firstRow: number;
}

interface Done {
  added: number;
  unmatchedManagers: number;
  withoutCheck: number;
  checksFailed: boolean;
}

const MAIN: StaffColumn[] = ["first", "last", "job", "start"];
const UPDATES_AT_ONCE = 8;
const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;

function ImportSteps({ onClose }: Readonly<{ onClose: () => void }>) {
  const id = useId();
  const { workspace, data, insert, update } = useHr();
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<StaffMapping>({});
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const isConstruction = workspace.organisation.industry === "construction";

  const read = useMemo(
    () =>
      file && hasNeeded(mapping)
        ? readStaff(file.rows, mapping, {
            existing: data.employees,
            today: todayKey(),
            firstRow: file.firstRow,
            asksForCard: isConstruction,
          })
        : null,
    [file, mapping, data.employees, isConstruction],
  );

  const start = (name: string, rows: Cell[][]) => {
    const top = findStaffHeadings(rows);
    const headings = rows[top].map((cell, index) => String(cell ?? "").trim() || `Column ${index + 1}`);
    const guessed = guessStaffMapping(headings);
    setFile({ name, headings, rows: rows.slice(top + 1), firstRow: top + 2 });
    setMapping(guessed);
    setShowAll(!hasNeeded(guessed));
  };

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      start(chosen.name, await readSpreadsheet(chosen, "people"));
    } catch (readError) {
      setFile(null);
      setError(readError instanceof Error ? readError.message : "This file could not be read.");
    }
    setBusy(false);
  };

  const save = async () => {
    if (!read) return;
    setBusy(true);
    // All or nothing: if one person cannot be saved, none are, so the file can be fixed and used again.
    const added = await insert(
      "employees",
      read.rows.map(({ employee }) => ({ ...employee, linked_user_id: null })),
    );
    if (!added) return setBusy(false);
    const idOf = new Map(added.map((person) => [person.employee_number, person.id]));
    const checks = read.rows.flatMap(({ employee, checkedOn, permissionEnds }) => {
      const employeeId = idOf.get(employee.employee_number);
      return employeeId && checkedOn
        ? [
            {
              employee_id: employeeId,
              permission: "From your staff list",
              checked_on: checkedOn,
              expires_on: permissionEnds,
              notes: null,
            },
          ]
        : [];
    });
    const savedChecks = checks.length > 0 ? await insert("right_to_work_checks", checks) : [];
    const { found, missing } = matchManagers(read.rows, added, [...data.employees, ...added]);
    for (let index = 0; index < found.length; index += UPDATES_AT_ONCE) {
      await Promise.all(
        found
          .slice(index, index + UPDATES_AT_ONCE)
          .map((row) => update("employees", row.id, { manager_employee_id: row.manager })),
      );
    }
    setBusy(false);
    setDone({
      added: added.length,
      unmatchedManagers: missing,
      withoutCheck: added.length - (savedChecks?.length ?? 0),
      checksFailed: savedChecks === null,
    });
  };

  if (done) {
    return (
      <>
        <Alert>
          <CircleCheck />
          <AlertTitle>{people(done.added)} added</AlertTitle>
          <AlertDescription>
            {done.checksFailed && <p>Their right-to-work dates could not be saved. Add them on the next page.</p>}
            {done.withoutCheck > 0 && (
              <p>{people(done.withoutCheck)} still need a right-to-work check recorded. That is the next job.</p>
            )}
            {done.unmatchedManagers > 0 && (
              <p>We could not find the line manager for {people(done.unmatchedManagers)}. Choose Edit to set it.</p>
            )}
            <p>Nobody has been given a login. Invite people under Access &amp; roles when you are ready.</p>
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
          <Link className={cn(buttonVariants())} href="/dashboard/hr/cleared-to-work" onClick={onClose}>
            See who is cleared
          </Link>
        </DialogFooter>
      </>
    );
  }

  const keys = showAll ? STAFF_COLUMN_KEYS : mapping.first === undefined ? (["name", "job", "start"] as const) : MAIN;
  return (
    <>
      <div className="-mx-1 flex max-h-[65dvh] min-w-0 flex-col gap-4 overflow-y-auto px-1">
        <Field>
          <FieldLabel htmlFor={`${id}-file`}>Your staff list</FieldLabel>
          <Input
            id={`${id}-file`}
            type="file"
            accept=".csv,.xlsx,.txt,.tsv"
            disabled={busy}
            onChange={(event) => void choose(event.target.files?.[0])}
          />
          <FieldDescription>
            Excel or CSV, with a name, job title and start date for each person. The file is read on your device. Only
            the columns shown here are saved, so pay, bank details and home addresses are left out.
          </FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        {!file && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => downloadCsv("staff-list-template.csv", STAFF_TEMPLATE)}>
              <Download data-icon="inline-start" />
              Get a blank list to fill in
            </Button>
            {workspace.mode === "demo" && (
              <Button variant="outline" onClick={() => start("Sample list", STAFF_TEMPLATE)}>
                <FileSpreadsheet data-icon="inline-start" />
                Try a sample list
              </Button>
            )}
          </div>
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
                    <FieldLabel htmlFor={`${id}-${key}`}>{STAFF_COLUMNS[key].label}</FieldLabel>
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
              <section aria-label="Preview" className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                <p className="font-medium">{people(read.rows.length)} ready to add</p>
                <ul className="flex flex-col gap-1">
                  {read.rows.slice(0, 5).map(({ employee }) => (
                    <li key={employee.employee_number} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">
                        {employee.first_name} {employee.last_name}
                        <span className="text-muted-foreground"> · {employee.job_title}</span>
                      </span>
                      <span className="text-muted-foreground shrink-0">{formatDate(employee.start_date)}</span>
                    </li>
                  ))}
                </ul>
                {read.rows.length > 5 && <p className="text-muted-foreground">And {read.rows.length - 5} more.</p>}
                {read.notes.map((note) => (
                  <p key={note} className="text-muted-foreground">
                    {note}
                  </p>
                ))}
                {read.skipped.length > 0 && (
                  <div className="text-muted-foreground">
                    <p>{read.skipped.length} left out:</p>
                    <ul className="list-disc pl-5">
                      {Object.entries(Object.groupBy(read.skipped, (row) => row.reason)).map(([reason, rows = []]) => (
                        <li key={reason}>
                          {reason}: row{" "}
                          {rows
                            .slice(0, 5)
                            .map(({ row }) => row)
                            .join(", ")}
                          {rows.length > 5 && ` and ${rows.length - 5} more`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ) : (
              <FieldError>Choose which columns hold the name, the job title and the start date.</FieldError>
            )}
          </>
        )}
      </div>
      <DialogFooter>
        <Button disabled={!read || read.rows.length === 0 || busy} onClick={() => void save()}>
          {busy && <Spinner data-icon="inline-start" />}
          {read && read.rows.length > 0 ? `Add ${people(read.rows.length)}` : "Add people"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function StaffImportButton() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Upload data-icon="inline-start" />
        Import staff
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import your staff list</DialogTitle>
          <DialogDescription>
            Add everyone at once from a spreadsheet. People already here are not added twice.
          </DialogDescription>
        </DialogHeader>
        {open && <ImportSteps onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
