"use client";

import { useState } from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ROLE_LABELS } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";

import { HrChat } from "../../_components/hr-chat";

/** Sample workspace only. With real logins, the database decides the role. */
export function TryRoles() {
  const [role, setRole] = useState<OrgRole>("legal");
  return (
    <section className="flex flex-col gap-3" aria-label="Try it as someone else">
      <Field className="max-w-xs">
        <FieldLabel htmlFor="try-role">Try it as someone else</FieldLabel>
        <NativeSelect id="try-role" value={role} onChange={(event) => setRole(event.target.value as OrgRole)}>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <HrChat key={role} agent="assistant" testRole={role} />
    </section>
  );
}
