"use client";

import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

export type FormValues = Record<string, string>;

export interface Option {
  value: string;
  label: string;
}

export interface FieldDefinition {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "date" | "time" | "number" | "select" | "textarea";
  options?: Option[];
  required?: boolean;
  /** Spans both columns. */
  wide?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  placeholder?: string;
  help?: string;
}

interface RecordDialogProps {
  label: ReactNode;
  title: string;
  description?: string;
  fields: FieldDefinition[];
  initial?: Record<string, string | number | null | undefined>;
  submitLabel?: string;
  /** Returns a message when the values cannot be saved. */
  validate?: (values: FormValues) => string | null;
  /** Returns true once saved, which closes the dialog. */
  onSubmit: (values: FormValues) => Promise<boolean>;
  buttonProps?: Omit<ComponentProps<typeof Button>, "onClick" | "children">;
}

function FieldControl({ field, id, value }: Readonly<{ field: FieldDefinition; id: string; value: string }>) {
  if (field.type === "select") {
    return (
      <NativeSelect id={id} name={field.name} defaultValue={value} required={field.required}>
        {!field.required && <NativeSelectOption value="">Not set</NativeSelectOption>}
        {field.options?.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    );
  }
  if (field.type === "textarea") {
    return (
      <Textarea
        id={id}
        name={field.name}
        defaultValue={value}
        required={field.required}
        placeholder={field.placeholder}
      />
    );
  }
  return (
    <Input
      id={id}
      name={field.name}
      type={field.type ?? "text"}
      defaultValue={value}
      required={field.required}
      min={field.min}
      max={field.max}
      step={field.step}
      placeholder={field.placeholder}
    />
  );
}

export function RecordDialog({
  label,
  title,
  description,
  fields,
  initial = {},
  submitLabel = "Save",
  validate,
  onSubmit,
  buttonProps,
}: RecordDialogProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = useId();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values: FormValues = {};
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string") values[name] = value.trim();
    }
    const missing = fields.find((field) => field.required && !values[field.name]);
    const problem = missing ? `${missing.label} is required.` : (validate?.(values) ?? null);
    setError(problem);
    if (problem) return;
    setSaving(true);
    const saved = await onSubmit(values);
    setSaving(false);
    if (saved) setOpen(false);
  };

  return (
    <>
      <Button
        {...buttonProps}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <form id={formId} onSubmit={(event) => void submit(event)}>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => (
                <Field
                  key={field.name}
                  className={field.wide || field.type === "textarea" ? "sm:col-span-2" : undefined}
                >
                  <FieldLabel htmlFor={`${formId}-${field.name}`}>{field.label}</FieldLabel>
                  <FieldControl
                    field={field}
                    id={`${formId}-${field.name}`}
                    value={String(initial[field.name] ?? "")}
                  />
                  {field.help && <FieldDescription>{field.help}</FieldDescription>}
                </Field>
              ))}
            </FieldGroup>
          </form>
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface ConfirmButtonProps {
  label: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  buttonProps?: Omit<ComponentProps<typeof Button>, "onClick" | "children">;
}

export function ConfirmButton({ label, title, description, confirmLabel, onConfirm, buttonProps }: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" {...buttonProps} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setOpen(false);
                void onConfirm();
              }}
            >
              {confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
