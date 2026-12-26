import type { Metadata } from "next";
import { ArrowUpRight, CalendarDays, Clock3, PoundSterling, Users, UserPlus, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
export const metadata: Metadata = { title: "HR Overview" };
const metrics = [
 { label: "People", value: "48", note: "Across 3 departments", icon: Users },
 { label: "Due to work today", value: "36", note: "12 shifts still to confirm", icon: CalendarDays },
 { label: "Hours this week", value: "1,248", note: "6 timesheets pending approval", icon: Clock3 },
 { label: "Estimated gross pay", value: "£42,680", note: "Illustrative pay period", icon: PoundSterling },
];
const staff = [
 { name: "Amelia Carter", role: "People & Culture", type: "Monthly salary", status: "Working" },
 { name: "Noah Williams", role: "Warehouse operative", type: "Hourly", status: "Working" },
 { name: "Olivia Patel", role: "Retail assistant", type: "Daily rate", status: "On leave" },
 { name: "George Thompson", role: "Delivery driver", type: "Zero-hours", status: "Not scheduled" },
];
const tasks = [
 { title: "Review 6 submitted timesheets", detail: "Timesheets · Approval required", tag: "Action needed" },
 { title: "Check 2 right-to-work document dates", detail: "People records · Due this month", tag: "Review" },
 { title: "Prepare the next pay run", detail: "Payroll · Draft only", tag: "Upcoming" },
];
export default function Page() {
 return <div className="flex flex-col gap-6">
  <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
   <div><div className="text-sm text-muted-foreground">Saturday, 26 December 2026 · UK workspace</div><h1 className="mt-1 text-3xl font-semibold tracking-tight">People overview</h1><p className="mt-1 text-sm text-muted-foreground">A clear view of your workforce, time and pay operations.</p></div>
   <div className="flex gap-2"><Button variant="outline">View reports</Button><Button><UserPlus className="mr-2 size-4"/>Add employee</Button></div>
  </header>
  <div className="rounded-xl border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-sm font-medium">Demo organisation</div><div className="text-xs text-muted-foreground">Example workspace · GBP · UK tax year 2026/27</div></div><Badge variant="secondary">Demo data</Badge></div></div>
  <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((m)=>{const Icon=m.icon;return <Card key={m.label}><CardContent className="p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{m.label}</span><Icon className="size-4"/></div><div className="mt-3 text-2xl font-semibold tracking-tight">{m.value}</div><div className="mt-1 text-xs text-muted-foreground">{m.note}</div></CardContent></Card>})}</section>
  <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
   <Card><CardHeader className="flex flex-row items-center justify-between"><div><CardTitle>Team snapshot</CardTitle><p className="text-sm text-muted-foreground">A sample of employee records</p></div><Button variant="ghost" size="sm">All employees <ArrowUpRight className="ml-1 size-4"/></Button></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-3 font-medium">Employee</th><th className="pb-3 font-medium">Role</th><th className="pb-3 font-medium">Pay type</th><th className="pb-3 font-medium">Status</th></tr></thead><tbody>{staff.map((s)=><tr key={s.name} className="border-b last:border-0"><td className="py-3 font-medium">{s.name}</td><td className="py-3 text-muted-foreground">{s.role}</td><td className="py-3">{s.type}</td><td className="py-3"><Badge variant={s.status==="Working"?"secondary":"outline"}>{s.status}</Badge></td></tr>)}</tbody></table></div></CardContent></Card>
   <Card><CardHeader><CardTitle>Needs attention</CardTitle><p className="text-sm text-muted-foreground">Items for your HR team</p></CardHeader><CardContent className="space-y-4">{tasks.map((t)=><div key={t.title} className="flex gap-3"><div className="mt-0.5 rounded-md bg-muted p-2"><AlertCircle className="size-4"/></div><div className="min-w-0 flex-1"><div className="text-sm font-medium">{t.title}</div><div className="mt-1 text-xs text-muted-foreground">{t.detail}</div><Badge variant="outline" className="mt-2">{t.tag}</Badge></div></div>)}</CardContent></Card>
  </section>
  <section className="grid gap-4 md:grid-cols-2"><Card><CardHeader><CardTitle>Pay period at a glance</CardTitle><p className="text-sm text-muted-foreground">Illustrative totals, not a calculated payroll</p></CardHeader><CardContent className="space-y-3"><div className="flex justify-between text-sm"><span className="text-muted-foreground">Hourly and daily workers</span><span className="font-medium">£18,420</span></div><div className="flex justify-between text-sm"><span className="text-muted-foreground">Salaried employees</span><span className="font-medium">£24,260</span></div><div className="flex justify-between border-t pt-3 text-sm font-semibold"><span>Estimated gross</span><span>£42,680</span></div></CardContent></Card><Card><CardHeader><CardTitle>Compliance workspace</CardTitle><p className="text-sm text-muted-foreground">UK guidance reference points</p></CardHeader><CardContent className="space-y-3 text-sm"><div className="flex gap-2"><CheckCircle2 className="size-4 text-emerald-600"/><span>UK tax year: 6 April 2026 – 5 April 2027</span></div><div className="flex gap-2"><CheckCircle2 className="size-4 text-emerald-600"/><span>Pay structures: salary, hourly, daily and variable hours</span></div><div className="flex gap-2"><AlertCircle className="size-4 text-amber-600"/><span>Payroll figures require verification before payment or HMRC filing</span></div></CardContent></Card></section>
  <p className="text-xs text-muted-foreground">Prototype only. All names, headcounts and financial figures are sample data. This workspace does not calculate payroll, submit RTI returns or store live employee records.</p>
 </div>
}