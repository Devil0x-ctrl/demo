"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatMoney } from "@/lib/hr/format";
import { type EditableLine, lineNet, MAX_LINES, parseLine, toEditableLine, VAT_RATES } from "@/lib/hr/invoice";
import type { InvoiceLine } from "@/lib/hr/types";

export const isLine = (line: InvoiceLine | string): line is InvoiceLine => typeof line !== "string";

interface LineEditorProps {
  lines: EditableLine[];
  onChange: (lines: EditableLine[]) => void;
  showProblems: boolean;
  showVat: boolean;
  showLabour: boolean;
}

/** The price lines on invoices and proposals. */
export function LineEditor({ lines, onChange, showProblems, showVat, showLabour }: Readonly<LineEditorProps>) {
  const changeLine = (key: string, changes: Partial<EditableLine>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...changes } : line)));

  return (
    <>
      {lines.map((line, index) => {
        const result = parseLine(line);
        const problem = showProblems && !isLine(result) ? result : null;
        return (
          <fieldset key={line.key} className="flex flex-col gap-3 rounded-lg border p-3">
            <legend className="sr-only">Line {index + 1}</legend>
            <FieldGroup className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field className="col-span-2 sm:col-span-4" data-invalid={Boolean(problem)}>
                <FieldLabel htmlFor={`line-${line.key}`}>Description</FieldLabel>
                <Input
                  id={`line-${line.key}`}
                  maxLength={300}
                  value={line.description}
                  aria-invalid={Boolean(problem)}
                  onChange={(event) => changeLine(line.key, { description: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`quantity-${line.key}`}>Quantity</FieldLabel>
                <Input
                  id={`quantity-${line.key}`}
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(event) => changeLine(line.key, { quantity: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`price-${line.key}`}>Price</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>£</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id={`price-${line.key}`}
                    aria-label="Price (£)"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={line.unit_price}
                    onChange={(event) => changeLine(line.key, { unit_price: event.target.value })}
                  />
                </InputGroup>
              </Field>
              {showVat && (
                <Field>
                  <FieldLabel htmlFor={`vat-${line.key}`}>VAT rate</FieldLabel>
                  <NativeSelect
                    id={`vat-${line.key}`}
                    value={line.vat_rate}
                    onChange={(event) => changeLine(line.key, { vat_rate: event.target.value })}
                  >
                    {VAT_RATES.map((rate) => (
                      <NativeSelectOption key={rate} value={String(rate)}>
                        {rate}%
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              )}
              {showLabour && (
                <Field>
                  <FieldLabel htmlFor={`kind-${line.key}`}>Type</FieldLabel>
                  <NativeSelect
                    id={`kind-${line.key}`}
                    value={line.is_labour ? "labour" : "materials"}
                    onChange={(event) => changeLine(line.key, { is_labour: event.target.value === "labour" })}
                  >
                    <NativeSelectOption value="labour">Labour</NativeSelectOption>
                    <NativeSelectOption value="materials">Materials</NativeSelectOption>
                  </NativeSelect>
                </Field>
              )}
            </FieldGroup>
            {problem && <FieldError>{problem}</FieldError>}
            {isLine(result) && (
              <p className="text-muted-foreground text-right text-sm tabular-nums">
                Line total {formatMoney(lineNet(result))}
                {showVat && " before VAT"}
              </p>
            )}
            {lines.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                className="self-end"
                onClick={() => onChange(lines.filter((row) => row.key !== line.key))}
              >
                <Trash2 data-icon="inline-start" />
                Remove line {index + 1}
              </Button>
            )}
          </fieldset>
        );
      })}
      <Button
        variant="outline"
        disabled={lines.length >= MAX_LINES}
        onClick={() => onChange([...lines, toEditableLine()])}
      >
        <Plus data-icon="inline-start" />
        Add line
      </Button>
    </>
  );
}
