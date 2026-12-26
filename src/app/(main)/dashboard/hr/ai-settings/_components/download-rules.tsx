"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DOWNLOAD_RULES, downloadRule } from "@/lib/hr/downloads";

import { useHr } from "../../_components/hr-provider";

export function DownloadRules() {
  const { data, can, insert, update } = useHr();
  const saved = data.integrations.find((row) => row.kind === "downloads");

  const change = async (who: string) => {
    if (saved) await update("integrations", saved.id, { settings: { who } }, "Download rule saved");
    else await insert("integrations", [{ kind: "downloads", settings: { who } }], "Download rule saved");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Spreadsheet downloads</CardTitle>
        <CardDescription>Decide who can take a file out of the app. Every download is logged.</CardDescription>
      </CardHeader>
      <CardContent>
        <Field className="max-w-sm">
          <FieldLabel htmlFor="download-rule">Who can download</FieldLabel>
          <NativeSelect
            id="download-rule"
            disabled={!can.admin}
            value={downloadRule(data)}
            onChange={(event) => void change(event.target.value)}
          >
            {Object.entries(DOWNLOAD_RULES).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription>
            {can.admin
              ? "This includes pay run files, so check payroll can still do its job."
              : "Only owners and administrators can change this."}
          </FieldDescription>
        </Field>
      </CardContent>
    </Card>
  );
}
