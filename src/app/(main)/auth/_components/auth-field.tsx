import type { ComponentProps } from "react";

import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface AuthFieldProps<T extends FieldValues>
  extends Pick<ComponentProps<typeof Input>, "type" | "placeholder" | "autoComplete"> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
}

export function AuthField<T extends FieldValues>({ control, name, label, ...inputProps }: AuthFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field className="gap-1.5" data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`auth-${name}`}>{label}</FieldLabel>
          <Input {...field} {...inputProps} id={`auth-${name}`} aria-invalid={fieldState.invalid} />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
