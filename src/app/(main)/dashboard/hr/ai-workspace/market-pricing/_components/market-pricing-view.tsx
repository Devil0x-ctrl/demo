"use client";
import { useMemo, useState } from "react";

import Link from "next/link";

import { ArrowLeft, Download, Plus, Search, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { PageGuide } from "../../../_components/page-guide";

type Row = {
  id: number;
  role: string;
  level: string;
  location: string;
  source: string;
  date: string;
  sample: number;
  low: number;
  median: number;
  high: number;
};
const seed: Row[] = [
  {
    id: 1,
    role: "Marketing Executive",
    level: "Mid",
    location: "London",
    source: "User-entered sample",
    date: "2026-10-01",
    sample: 24,
    low: 28000,
    median: 35000,
    high: 42000,
  },
  {
    id: 2,
    role: "HR Administrator",
    level: "Entry",
    location: "UK wide",
    source: "User-entered sample",
    date: "2026-09-15",
    sample: 18,
    low: 23000,
    median: 27000,
    high: 31000,
  },
  {
    id: 3,
    role: "Finance Officer",
    level: "Mid",
    location: "London",
    source: "User-entered sample",
    date: "2026-08-01",
    sample: 12,
    low: 29000,
    median: 34000,
    high: 40000,
  },
];
export function MarketPricingView() {
  const [rows, S] = useState(seed),
    [role, R] = useState("Marketing Executive"),
    [level, L] = useState("Mid"),
    [location, G] = useState("London"),
    [source, C] = useState(""),
    [date, D] = useState("2026-12-01"),
    [sample, N] = useState("10"),
    [low, A] = useState("30000"),
    [median, M] = useState("36000"),
    [high, H] = useState("44000"),
    [salary, P] = useState("32000"),
    [query, Q] = useState("");
  const matches = useMemo(
    () =>
      rows.filter((x) =>
        (x.role + " " + x.level + " " + x.location + " " + x.source).toLowerCase().includes(query.toLowerCase()),
      ),
    [rows, query],
  );
  const current = Number(salary) || 0,
    mid = Number(median) || 0,
    ratio = mid ? current / mid : 0,
    position = mid ? ((current - mid) / mid) * 100 : 0;
  const add = () => {
    if (
      !role.trim() ||
      !source.trim() ||
      Number(high) <= Number(low) ||
      Number(median) < Number(low) ||
      Number(median) > Number(high) ||
      Number(sample) < 1
    )
      return;
    S((old) => [
      {
        id: Date.now(),
        role,
        level,
        location,
        source,
        date,
        sample: Number(sample),
        low: Number(low),
        median: Number(median),
        high: Number(high),
      },
      ...old,
    ]);
  };
  const csv = () => {
    const data = [
      "Role,Level,Location,Source,Date,Sample,Min,Median,Max",
      ...rows.map((x) => [x.role, x.level, x.location, x.source, x.date, x.sample, x.low, x.median, x.high].join(",")),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
    a.download = "uk-market-benchmarks.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-6">
      <header>
        <Link href="/dashboard/hr/ai-workspace" className="text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="mr-1 inline size-4" />
          AI Workspace
        </Link>
        <p className="mt-3 text-sm text-muted-foreground">AI & insights / Market data</p>
        <h1 className="text-3xl font-semibold">AI Market Pricing</h1>
        <p className="text-sm text-muted-foreground">
          Build a UK benchmark library from salary data your organisation supplies.
        </p>
        <Badge variant="outline" className="mt-2">
          No third-party salary feed connected
        </Badge>
        <PageGuide />
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Compare a role</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label>Job title</Label>
            <Input value={role} onChange={(e) => R(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Level</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2"
              value={level}
              onChange={(e) => L(e.target.value)}
            >
              {["Entry", "Junior", "Mid", "Senior", "Lead", "Manager", "Director"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Location</Label>
            <Input value={location} onChange={(e) => G(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Current salary (£)</Label>
            <Input type="number" value={salary} onChange={(e) => P(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Entered market median</p>
            <p className="text-2xl font-semibold">£{mid.toLocaleString("en-GB")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Compa-ratio</p>
            <p className="text-2xl font-semibold">{mid ? ratio.toFixed(2) + "x" : "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Position vs median</p>
            <p className="text-2xl font-semibold">
              {mid ? (position > 0 ? "+" : "") + position.toFixed(1) + "%" : "—"}
            </p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Add a benchmark record</CardTitle>
          <p className="text-sm text-muted-foreground">
            Enter a real source, collection date and sample size. Example rows are illustrative only.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>Benchmark source</Label>
              <Input value={source} onChange={(e) => C(e.target.value)} placeholder="Survey / provider / dataset" />
            </div>
            <div className="space-y-1">
              <Label>Data date</Label>
              <Input type="date" value={date} onChange={(e) => D(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Sample size</Label>
              <Input type="number" min="1" value={sample} onChange={(e) => N(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Min / median / max (£)</Label>
              <div className="flex gap-1">
                <Input type="number" value={low} onChange={(e) => A(e.target.value)} />
                <Input type="number" value={median} onChange={(e) => M(e.target.value)} />
                <Input type="number" value={high} onChange={(e) => H(e.target.value)} />
              </div>
            </div>
          </div>
          <Button onClick={add}>
            <Plus className="mr-2 size-4" />
            Add benchmark
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Benchmark library</CardTitle>
            <div className="flex gap-2">
              <Input
                className="w-48"
                placeholder="Search roles, places..."
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <Button variant="outline" onClick={csv}>
                <Download className="mr-2 size-4" />
                CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-2">Role / level</th>
                  <th className="pb-2">Location</th>
                  <th className="pb-2">Range</th>
                  <th className="pb-2">Median</th>
                  <th className="pb-2">Source / date</th>
                  <th className="pb-2">Quality</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {matches.map((x) => (
                  <tr className="border-b" key={x.id}>
                    <td className="py-3 font-medium">
                      {x.role}
                      <div className="text-xs text-muted-foreground">{x.level}</div>
                    </td>
                    <td>{x.location}</td>
                    <td>
                      £{x.low.toLocaleString("en-GB")} – £{x.high.toLocaleString("en-GB")}
                    </td>
                    <td>£{x.median.toLocaleString("en-GB")}</td>
                    <td>
                      {x.source}
                      <div className="text-xs text-muted-foreground">{x.date}</div>
                    </td>
                    <td>
                      <Badge variant={x.sample >= 20 ? "secondary" : "outline"}>
                        {x.sample >= 20 ? "Better sample" : "Limited sample"} · n={x.sample}
                      </Badge>
                    </td>
                    <td>
                      <Button size="icon" variant="ghost" onClick={() => S((old) => old.filter((y) => y.id !== x.id))}>
                        <Trash2 className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        <Search className="mr-1 inline size-3" />
        Quality labels here use sample count only, not a statistical validation. Match job scope, level, sector,
        location, working hours, bonus basis and survey methodology before comparing pay.
      </p>
    </div>
  );
}
