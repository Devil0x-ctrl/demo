"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const trend = [
  { month: "Jul", headcount: 39, starters: 3, leavers: 1 },
  { month: "Aug", headcount: 41, starters: 4, leavers: 2 },
  { month: "Sep", headcount: 42, starters: 2, leavers: 1 },
  { month: "Oct", headcount: 44, starters: 3, leavers: 1 },
  { month: "Nov", headcount: 46, starters: 3, leavers: 1 },
  { month: "Dec", headcount: 48, starters: 3, leavers: 1 },
];
const departments = [
  { name: "Operations", people: 18 },
  { name: "Retail", people: 14 },
  { name: "People", people: 7 },
  { name: "Finance", people: 5 },
  { name: "Leadership", people: 4 },
];
const absence = [
  { name: "Present", value: 38, fill: "hsl(var(--chart-1))" },
  { name: "On leave", value: 6, fill: "hsl(var(--chart-2))" },
  { name: "Other", value: 4, fill: "hsl(var(--chart-3))" },
];

export function HrInsights() {
  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Workforce trend</CardTitle>
          <p className="text-sm text-muted-foreground">Headcount over the last six months</p>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="headcountFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="headcount" stroke="hsl(var(--chart-1))" strokeWidth={2.5} fill="url(#headcountFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>People by department</CardTitle>
          <p className="text-sm text-muted-foreground">Current illustrative workforce mix</p>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments} layout="vertical" margin={{ top: 2, right: 12, left: 4, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={88} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="people" name="Employees" fill="hsl(var(--chart-2))" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Today’s workforce status</CardTitle>
          <p className="text-sm text-muted-foreground">Illustrative snapshot of 48 people</p>
        </CardHeader>
        <CardContent>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={absence} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>
                  {absence.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
            {absence.map((item) => <span key={item.name} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: item.fill }} />{item.name}: {item.value}</span>)}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Starters and leavers</CardTitle>
          <p className="text-sm text-muted-foreground">Monthly employee movement</p>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="starters" name="Starters" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="leavers" name="Leavers" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground xl:col-span-2">All chart values are synthetic demo data. Connect an organisation database before using these figures for operational decisions.</p>
    </section>
  );
}
