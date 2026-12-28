import type { ReactNode } from "react";

export function Section({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export function Facts({ rows }: Readonly<{ rows: [label: string, value: string][] }>) {
  return (
    <dl className="divide-y border-y">
      {rows.map(([label, value]) => (
        <div key={`${label}${value}`} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
          <dt className="text-muted-foreground min-w-0 break-words">{label}</dt>
          <dd className="min-w-0 font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
