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
  description?: string;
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
  /** Ideas offered while typing. Anything else can still be typed. */
  suggestions?: string[];
  /** Only asks this question when the other answers make it relevant. */
  showWhen?: (values: FormValues) => boolean;
}

interface RecordDialogProps {
  label: ReactNode;
  title: string;
  description?: string;
  fields: FieldDefinition[];
  initial?: Record<string, string | number | null | undefined>;
  submitLabel?: string;
  /** Asks this question first, as large buttons. The answer is passed on with the other values. */
  chooser?: { name: string; label: string; options: Option[] };
  /** Worked out from the answers so far, and shown under the form. */
  note?: (values: FormValues) => string | null;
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
        {/* A required question is never answered by default, so nobody confirms a check by accident. */}
        {(!field.required || !value) && (
          <NativeSelectOption value="">{field.required ? "Choose…" : "Not set"}</NativeSelectOption>
        )}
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
    <>
      <Input
        list={field.suggestions ? `${id}-ideas` : undefined}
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
      {field.suggestions && (
        <datalist id={`${id}-ideas`}>
          {field.suggestions.map((idea) => (
            <option key={idea} value={idea} />
          ))}
        </datalist>
      )}
    </>
  );
}

function readForm(form: HTMLFormElement): FormValues {
  const values: FormValues = {};
  for (const [name, value] of new FormData(form)) {
    if (typeof value === "string") values[name] = value.trim();
  }
  return values;
}

export function RecordDialog({
  label,
  title,
  description,
  fields,
  initial = {},
  submitLabel = "Save",
  chooser,
  note,
  validate,
  onSubmit,
  buttonProps,
}: RecordDialogProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = useId();
  const starting: FormValues = Object.fromEntries(
    Object.entries(initial).map(([name, value]) => [name, String(value ?? "")]),
  );
  // What each question starts with. Typed answers live in the form itself.
  const [origin, setOrigin] = useState<FormValues>({});
  const [values, setValues] = useState<FormValues>({});
  const begin = (answers: FormValues) => {
    setOrigin(answers);
    setValues(answers);
  };
  const choosing = Boolean(chooser && !values[chooser.name]);
  const visible = fields.filter((field) => field.showWhen?.(values) ?? true);
  const hint = choosing ? null : note?.(values);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answers = readForm(event.currentTarget);
    const missing = visible.find((field) => field.required && !answers[field.name]);
    const problem = missing ? `Please answer: ${missing.label}` : (validate?.(answers) ?? null);
    setError(problem);
    if (problem) return;
    setSaving(true);
    const saved = await onSubmit(answers);
    setSaving(false);
    if (saved) setOpen(false);
  };

  return (
    <>
      <Button
        {...buttonProps}
        onClick={() => {
          setError(null);
          begin(starting);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {(choosing || description) && (
              <DialogDescription>{choosing ? chooser?.label : description}</DialogDescription>
            )}
          </DialogHeader>
          {choosing && chooser ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {chooser.options.map((option) => (
                <Button
                  key={option.value}
                  variant="outline"
                  className="h-auto min-w-0 flex-col items-start gap-0.5 p-3 text-left whitespace-normal"
                  onClick={() => begin({ ...starting, [chooser.name]: option.value })}
                >
                  <span className="font-medium">{option.label}</span>
                  {option.description && (
                    <span className="text-muted-foreground text-xs font-normal">{option.description}</span>
                  )}
                </Button>
              ))}
            </div>
          ) : (
            <form
              id={formId}
              onSubmit={(event) => void submit(event)}
              onChange={(event) => setValues(readForm(event.currentTarget))}
            >
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                {visible.map((field) => (
                  <Field
                    key={field.name}
                    className={field.wide || field.type === "textarea" ? "sm:col-span-2" : undefined}
                  >
                    <FieldLabel htmlFor={`${formId}-${field.name}`}>{field.label}</FieldLabel>
                    <FieldControl field={field} id={`${formId}-${field.name}`} value={origin[field.name] ?? ""} />
                    {field.help && <FieldDescription>{field.help}</FieldDescription>}
                  </Field>
                ))}
              </FieldGroup>
            </form>
          )}
          {hint && (
            <p className="bg-muted rounded-md p-3 text-sm" aria-live="polite">
              {hint}
            </p>
          )}
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            {!choosing && (
              <Button type="submit" form={formId} disabled={saving}>
                {saving && <Spinner data-icon="inline-start" />}
                {submitLabel}
              </Button>
            )}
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
