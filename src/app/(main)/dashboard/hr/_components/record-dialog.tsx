"use client";

import { type ComponentProps, type FormEvent, type ReactNode, useId, useRef, useState } from "react";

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
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import {
  askedAnswers,
  type FieldDefinition,
  type FormValues,
  fieldProblem,
  type Option,
  visibleFields,
} from "@/lib/hr/form-rules";

import { FormField } from "./form-field";

export type { FieldDefinition, FormValues, Option } from "@/lib/hr/form-rules";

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
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Stays set after a save, because the form can still be clicked while it fades out.
  const submitted = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [values, setValues] = useState<FormValues>({});
  // What the form opened with, to tell whether anything would be lost.
  const [origin, setOrigin] = useState<FormValues>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const begin = (answers: FormValues) => {
    setValues(answers);
    setOrigin(answers);
    setProblems({});
    setError(null);
    setLeaving(false);
  };
  const choosing = Boolean(chooser && !values[chooser.name]);
  const asked = visibleFields(fields, values);
  const answers = {
    ...(chooser ? { [chooser.name]: values[chooser.name] ?? "" } : {}),
    ...askedAnswers(asked, values),
  };
  const needed = asked.filter((field) => field.required);
  const answered = needed.filter((field) => answers[field.name]).length;
  const hint = choosing ? null : note?.(answers);
  const changed = asked.some((field) => (values[field.name] ?? "") !== (origin[field.name] ?? ""));

  const setProblem = (name: string, problem: string | null) =>
    setProblems(({ [name]: _previous, ...others }) => (problem ? { ...others, [name]: problem } : others));

  const close = () => {
    if (saving) return;
    if (changed && !leaving) setLeaving(true);
    else setOpen(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitted.current) return;
    setLeaving(false);
    const found = asked.flatMap((field) => {
      const problem = fieldProblem(field, answers[field.name]);
      return problem ? [[field.name, problem] as const] : [];
    });
    setProblems(Object.fromEntries(found));
    if (found.length > 0) {
      setError(found.length === 1 ? "Check the highlighted answer." : `Check the ${found.length} highlighted answers.`);
      const first = document.getElementById(`${formId}-${found[0][0]}`);
      (first?.querySelector<HTMLElement>("button") ?? first)?.focus();
      return;
    }
    const problem = validate?.(answers) ?? null;
    setError(problem);
    if (problem) return;
    submitted.current = true;
    setSaving(true);
    const saved = await onSubmit(answers);
    setSaving(false);
    submitted.current = saved;
    if (saved) setOpen(false);
  };

  return (
    <>
      <Button
        {...buttonProps}
        onClick={() => {
          begin(Object.fromEntries(Object.entries(initial).map(([name, value]) => [name, String(value ?? "")])));
          submitted.current = false;
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-xl">
          <DialogHeader className="pr-8">
            <DialogTitle>{title}</DialogTitle>
            {(choosing || description) && (
              <DialogDescription>{choosing ? chooser?.label : description}</DialogDescription>
            )}
          </DialogHeader>
          {/* Only the questions scroll, so the title and the Save button never go out of reach. */}
          <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-1">
            {choosing && chooser ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {chooser.options.map((option) => (
                  <Button
                    key={option.value}
                    variant="outline"
                    className="h-auto min-w-0 flex-col items-start gap-0.5 p-3 text-left whitespace-normal"
                    onClick={() => begin({ ...values, [chooser.name]: option.value })}
                  >
                    <span className="font-medium">{option.label}</span>
                    {option.description && (
                      <span className="text-muted-foreground text-xs font-normal">{option.description}</span>
                    )}
                  </Button>
                ))}
              </div>
            ) : (
              <form id={formId} noValidate onSubmit={(event) => void submit(event)}>
                <FieldGroup className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
                  {asked.map((field) => (
                    <FormField
                      key={field.name}
                      field={field}
                      id={`${formId}-${field.name}`}
                      value={values[field.name] ?? ""}
                      problem={problems[field.name]}
                      onChange={(value) => {
                        setValues((previous) => ({ ...previous, [field.name]: value }));
                        setLeaving(false);
                        setError(null);
                        // A highlighted answer clears as soon as it is right.
                        if (problems[field.name]) setProblem(field.name, fieldProblem(field, value.trim()));
                      }}
                      onBlur={() => {
                        // Empty answers wait until Save, so nobody is told off for tabbing past.
                        if (answers[field.name]) setProblem(field.name, fieldProblem(field, answers[field.name]));
                      }}
                    />
                  ))}
                </FieldGroup>
              </form>
            )}
          </div>
          {hint && (
            <p className="bg-muted rounded-md p-3 text-sm" aria-live="polite">
              {hint}
            </p>
          )}
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter className="flex-row flex-wrap items-center justify-end">
            {leaving ? (
              <>
                <p className="mr-auto text-sm font-medium" role="alert">
                  Leave without saving?
                </p>
                <Button variant="outline" onClick={() => setLeaving(false)}>
                  Keep editing
                </Button>
                <Button variant="destructive" onClick={() => setOpen(false)}>
                  Leave
                </Button>
              </>
            ) : (
              <>
                {!choosing && needed.length > 2 && (
                  <p className="text-muted-foreground mr-auto text-xs tabular-nums">
                    {answered === needed.length ? "Ready to save" : `${answered} of ${needed.length} required answers`}
                  </p>
                )}
                <Button variant="outline" disabled={saving} onClick={close}>
                  Cancel
                </Button>
                {!choosing && (
                  <Button type="submit" form={formId} disabled={saving}>
                    {saving && <Spinner data-icon="inline-start" />}
                    {submitLabel}
                  </Button>
                )}
              </>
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
