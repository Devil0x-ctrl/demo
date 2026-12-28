"use client";

import { CircleAlert, CircleCheck, Clock3, ExternalLink, Info } from "lucide-react";

import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { formatDate, formatMoney } from "@/lib/hr/format";
import type { WorkRecord } from "@/lib/hr/types";
import { findStatus, text, type WorkCheck, type WorkField, type WorkModule } from "@/lib/hr/work";

import { StatusBadge } from "../../_components/page-kit";

/** Pass the other records too, so a link to one of them shows its name. */
export function formatAnswer(field: WorkField, record: WorkRecord, records: WorkRecord[] = []): string {
  const value = record.data[field.name];
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "money") return formatMoney(Number(value));
  if (field.type === "date") return formatDate(text(value));
  if (field.type === "record") return records.find((row) => row.id === value)?.title ?? "Deleted";
  if (field.type === "yesno") return value === "yes" ? "Yes" : "No";
  if (field.type === "select") return field.options?.find((option) => option.value === value)?.label ?? text(value);
  return text(value);
}

export function WorkStatusBadge({ module, record }: Readonly<{ module: WorkModule; record: WorkRecord }>) {
  const status = findStatus(module, record);
  const tones = { good: "active", bad: "declined" };
  return <StatusBadge status={status?.tone ? tones[status.tone] : "open"} label={status?.label ?? record.status} />;
}

const ICONS = {
  urgent: <CircleAlert className="text-destructive" />,
  soon: <Clock3 />,
  ok: <CircleCheck className="text-muted-foreground" />,
  info: <Info className="text-muted-foreground" />,
};

export function CheckItem({ check }: Readonly<{ check: WorkCheck }>) {
  return (
    <Item size="sm" variant={check.level === "urgent" ? "outline" : "default"}>
      <ItemMedia variant="icon">{ICONS[check.level]}</ItemMedia>
      <ItemContent>
        <ItemTitle>{check.title}</ItemTitle>
        <ItemDescription>{check.detail}</ItemDescription>
      </ItemContent>
      {check.source && (
        <ItemActions>
          <a
            className="flex items-center gap-1 text-xs underline underline-offset-4"
            href={check.source}
            target="_blank"
            rel="noreferrer"
          >
            Official guide
            <ExternalLink className="size-3" />
          </a>
        </ItemActions>
      )}
    </Item>
  );
}
