"use client";

import { type ReactNode, useState } from "react";

import { Inbox, type LucideIcon, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { titleCase } from "@/lib/hr/format";

export function PageHeader({
  section,
  title,
  description,
  children,
}: Readonly<{ section: string; title: string; description: string; children?: ReactNode }>) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-sm">{section}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground max-w-2xl text-sm">{description}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export interface Stat {
  label: string;
  value: string | number;
  note?: string;
  icon?: LucideIcon;
}

export function StatGrid({ stats }: Readonly<{ stats: Stat[] }>) {
  return (
    <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, note, icon: Icon }) => (
        <Card key={label} size="sm">
          <CardHeader>
            <CardDescription>{label}</CardDescription>
            <p className="text-2xl font-semibold tabular-nums">{value}</p>
            {Icon && (
              <CardAction>
                <Icon className="text-muted-foreground size-4" aria-hidden="true" />
              </CardAction>
            )}
          </CardHeader>
          {note && <CardContent className="text-muted-foreground text-xs">{note}</CardContent>}
        </Card>
      ))}
    </section>
  );
}

const POSITIVE = new Set(["active", "approved", "published", "completed", "paid", "exported", "hired"]);
const NEGATIVE = new Set(["declined", "rejected", "terminated", "expired"]);

export function StatusBadge({ status, label }: Readonly<{ status: string; label?: string }>) {
  const variant = NEGATIVE.has(status) ? "destructive" : POSITIVE.has(status) ? "secondary" : "outline";
  return <Badge variant={variant}>{label ?? titleCase(status)}</Badge>;
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
}: Readonly<{ title: string; description: string; icon?: LucideIcon }>) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "right";
}

interface RecordTableProps<T> {
  title: string;
  description?: string;
  rows: T[];
  columns: Column<T>[];
  emptyTitle: string;
  emptyDescription: string;
  /** Text to match when searching. Leave out to hide the search box. */
  searchText?: (row: T) => string;
  toolbar?: ReactNode;
}

const PAGE_SIZE = 15;

export function RecordTable<T extends { id: string }>({
  title,
  description,
  rows,
  columns,
  emptyTitle,
  emptyDescription,
  searchText,
  toolbar,
}: RecordTableProps<T>) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const needle = query.trim().toLowerCase();
  const matches = searchText && needle ? rows.filter((row) => searchText(row).toLowerCase().includes(needle)) : rows;
  const lastPage = Math.max(0, Math.ceil(matches.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = matches.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {(toolbar || searchText) && (
          <div className="flex flex-wrap items-center gap-2">
            {searchText && (
              <InputGroup className="max-w-xs">
                <InputGroupInput
                  type="search"
                  aria-label={`Search ${title.toLowerCase()}`}
                  placeholder="Search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(0);
                  }}
                />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
            )}
            {toolbar}
          </div>
        )}
        {visible.length === 0 ? (
          <EmptyState
            title={needle ? "No matches" : emptyTitle}
            description={needle ? "Try a different search." : emptyDescription}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.header} className={column.align === "right" ? "text-right" : undefined}>
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((column) => (
                    <TableCell
                      key={column.header}
                      className={column.align === "right" ? "text-right tabular-nums" : undefined}
                    >
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {lastPage > 0 && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground text-sm">
              Page {currentPage + 1} of {lastPage + 1} · {matches.length} records
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === lastPage}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TwoLine({ primary, secondary }: Readonly<{ primary: ReactNode; secondary?: ReactNode }>) {
  return (
    <div className="flex flex-col">
      <span className="font-medium">{primary}</span>
      {secondary && <span className="text-muted-foreground text-xs">{secondary}</span>}
    </div>
  );
}

export function RowActions({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="flex justify-end gap-1">{children}</div>;
}
