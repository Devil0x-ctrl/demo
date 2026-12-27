"use client";

import type { ComponentProps } from "react";

import { cn } from "cn";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type FieldDefinition, splitLabel } from "@/lib/hr/form-rules";

interface FormFieldProps {
  field: FieldDefinition;
  id: string;
  value: string;
  problem?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/** A few short answers are quicker to press than to find in a list. */
const isShortList = ({ options = [] }: FieldDefinition) =>
  options.length > 1 && options.length <= 3 && options.reduce((sum, { label }) => sum + label.length, 0) <= 30;

function Control({ field, id, value, problem, onChange, onBlur }: Readonly<FormFieldProps>) {
  const { name, unit } = splitLabel(field.label);
  const describedBy = cn(field.help && `${id}-help`, problem && `${id}-problem`) || undefined;
  const shared = { id, name: field.name, "aria-invalid": Boolean(problem), "aria-describedby": describedBy };

  if (field.type === "select" && isShortList(field)) {
    return (
      <ToggleGroup
        id={id}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy}
        variant="outline"
        spacing={0}
        className="w-full"
        value={value ? [value] : []}
        // Pressing the chosen answer again clears it, unless an answer is needed.
        onValueChange={(chosen) => (chosen[0] || !field.required) && onChange(chosen[0] ?? "")}
      >
        {field.options?.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            aria-invalid={Boolean(problem)}
            className="aria-pressed:bg-primary aria-pressed:text-primary-foreground min-w-0 flex-1"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    );
  }
  if (field.type === "select") {
    return (
      <NativeSelect
        {...shared}
        className="w-full"
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      >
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
        {...shared}
        value={value}
        placeholder={field.placeholder}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  const input: ComponentProps<typeof Input> = {
    ...shared,
    type: field.type ?? "text",
    inputMode: field.type === "number" ? "decimal" : undefined,
    list: field.suggestions ? `${id}-ideas` : undefined,
    value,
    min: field.min,
    max: field.max,
    step: field.step,
    placeholder: field.placeholder,
    onBlur,
    onChange: (event) => onChange(event.target.value),
    // Scrolling past a number must not change it.
    onWheel: field.type === "number" ? (event) => event.currentTarget.blur() : undefined,
  };
  return (
    <>
      {unit ? (
        <InputGroup>
          {unit === "£" && (
            <InputGroupAddon>
              <InputGroupText>£</InputGroupText>
            </InputGroupAddon>
          )}
          <InputGroupInput {...input} aria-label={`${name} (${unit})`} />
          {unit !== "£" && (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{unit}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      ) : (
        <Input {...input} />
      )}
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

/** One question: its label, its answer, its help and what is wrong with it. */
export function FormField(props: Readonly<FormFieldProps>) {
  const { field, id, problem } = props;
  return (
    <Field
      data-invalid={Boolean(problem)}
      className={field.wide || field.type === "textarea" ? "sm:col-span-2" : undefined}
    >
      <div className="flex items-baseline justify-between gap-2">
        <FieldLabel id={`${id}-label`} htmlFor={id}>
          {splitLabel(field.label).name}
        </FieldLabel>
        {!field.required && <span className="text-muted-foreground shrink-0 text-xs">Optional</span>}
      </div>
      <Control {...props} />
      {problem && <FieldError id={`${id}-problem`}>{problem}</FieldError>}
      {field.help && <FieldDescription id={`${id}-help`}>{field.help}</FieldDescription>}
    </Field>
  );
}
