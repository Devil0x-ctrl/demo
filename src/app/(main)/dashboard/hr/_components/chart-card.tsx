"use client";

import { type ReactElement, type ReactNode, useState } from "react";

import { ChartNoAxesColumn, Table2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { EmptyState } from "./page-kit";

/**
 * Checked for colour blindness and contrast in light and dark. This is always the main figure.
 * It is blue unless the chosen look sets a colour of its own.
 */
export const CHART_BLUE = { light: "var(--chart-main, #257de0)", dark: "var(--chart-main, #338ced)" };
export const CHART_ORANGE = { light: "#f47230", dark: "#e76624" };

interface ChartCardProps {
  title: string;
  description: string;
  /** The one figure to take away, and what it is compared with. */
  headline: string;
  note?: string;
  config: ChartConfig;
  /** The same figures as a table: headings, then one row for each point. */
  columns: string[];
  rows: (string | number)[][];
  isEmpty?: boolean;
  emptyTitle?: string;
  controls?: ReactNode;
  className?: string;
  children: ReactElement;
}

export function ChartCard(props: Readonly<ChartCardProps>) {
  const { title, description, headline, note, config, columns, rows, isEmpty, emptyTitle, controls, children } = props;
  const [asTable, setAsTable] = useState(false);
  const series = Object.entries(config);

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {!isEmpty && (
          <CardAction className="flex items-center gap-1">
            {controls}
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={asTable ? `Show ${title} as a chart` : `Show ${title} as a table`}
              onClick={() => setAsTable(!asTable)}
            >
              {asTable ? <ChartNoAxesColumn /> : <Table2 />}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {isEmpty ? (
          <EmptyState
            title={emptyTitle ?? "Nothing to show yet"}
            description="This fills in as you add records."
            icon={ChartNoAxesColumn}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-2xl font-semibold tracking-tight">{headline}</span>
                {note && <span className="text-muted-foreground text-sm">{note}</span>}
              </p>
              {series.length > 1 && (
                <ul className="text-muted-foreground flex flex-wrap gap-3 text-xs">
                  {series.map(([key, item]) => (
                    <li key={key} className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="size-2.5 rounded-xs bg-(--key-light) dark:bg-(--key-dark)"
                        style={
                          { "--key-light": item.theme?.light, "--key-dark": item.theme?.dark } as React.CSSProperties
                        }
                      />
                      {item.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {asTable ? (
              <div className="max-h-80 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {columns.map((column, index) => (
                        <TableHead key={column} className={index > 0 ? "text-right" : undefined}>
                          {column}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row[0]}>
                        {row.map((cell, index) => (
                          <TableCell key={columns[index]} className={index > 0 ? "text-right tabular-nums" : undefined}>
                            {cell}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <ChartContainer config={config} className="aspect-auto h-56 w-full">
                {children}
              </ChartContainer>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

interface TipProps<Row> {
  active?: boolean;
  payload?: readonly { payload?: Row }[];
  /** Names the point, then lists its figures. */
  read: (row: Row) => { title: string; lines: [name: string, value: string][] };
}

/** The box that follows the pointer. Values come first in weight, because they are what people look for. */
export function ChartTip<Row>({ active, payload, read }: Readonly<TipProps<Row>>) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const { title, lines } = read(row);
  return (
    <div className="bg-popover text-popover-foreground flex min-w-36 flex-col gap-1.5 rounded-lg border px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground">{title}</p>
      {lines.map(([name, value]) => (
        <p key={name} className="flex justify-between gap-4">
          <span>{name}</span>
          <span className="font-semibold tabular-nums">{value}</span>
        </p>
      ))}
    </div>
  );
}

export function PeriodPicker({
  value,
  options,
  onChange,
  label,
}: Readonly<{
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
  label: string;
}>) {
  return (
    <ToggleGroup
      aria-label={label}
      size="sm"
      value={[String(value)]}
      // One period is always chosen, so pressing it again does nothing.
      onValueChange={(chosen) => chosen[0] && onChange(Number(chosen[0]))}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={String(option.value)}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
