"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, CalendarDays, Check, Clock3, Download, Sparkles, Users, WandSparkles, Plus, ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Shift = { id: string; employee: string; role: string; date: string; start: string; end: string; status: "Draft" | "Published"; };
type Leave = { id: string; employee: string; date: string; reason: string; status: "Pending" | "Approved" };
const employees = ["Amelia Carter", "Noah Williams", "Olivia Patel", "George Thompson"];
const roles = ["Team lead", "Customer service", "Operations", "Front of house"];
const key = "ninjabyte-rota-v1";
const leaveKey = "ninjabyte-rota-leave-v1";
const dateKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const initialShifts: Shift[] = [
 { id: "R-01", employee: "Amelia Carter", role: "Team lead", date: "2026-12-28", start: "09:00", end: "17:00", status: "Published" },
 { id: "R-02", employee: "Noah Williams", role: "Operations", date: "2026-12-28", start: "08:00", end: "16:00", status: "Published" },
 { id: "R-03", employee: "Olivia Patel", role: "Customer service", date: "2026-12-29", start: "10:00", end: "18:00", status: "Draft" },
];
const initialLeave: Leave[] = [{ id: "L-01", employee: "Olivia Patel", date: "2026-12-30", reason: "Personal leave", status: "Pending" }];

export default function RotaPage() {
 const [shifts, setShifts] = useState<Shift[]>(initialShifts);
 const [leave, setLeave] = useState<Leave[]>(initialLeave);
 const [week, setWeek] = useState(new Date("2026-12-28T12:00:00"));
 const [ready, setReady] = useState(false);
 const [clockedIn, setClockedIn] = useState(false);
 const [clockTime, setClockTime] = useState<string | null>(null);
 const [notice, setNotice] = useState("");
 const [demand, setDemand] = useState("3");
 const [formOpen, setFormOpen] = useState(false);\n const [leaveFormOpen, setLeaveFormOpen] = useState(false);\n const [leaveForm, setLeaveForm] = useState({ employee: employees[0], date: "2026-12-31", reason: "Annual leave" });
 const [form, setForm] = useState({ employee: employees[0], role: roles[0], date: "2026-12-28", start: "09:00", end: "17:00" });

 useEffect(() => {
  try {
   const saved = localStorage.getItem(key); if (saved) setShifts(JSON.parse(saved));
   const savedLeave = localStorage.getItem(leaveKey); if (savedLeave) setLeave(JSON.parse(savedLeave));
   const clock = localStorage.getItem("ninjabyte-clock-v1"); if (clock) { const parsed = JSON.parse(clock); setClockedIn(parsed.in); setClockTime(parsed.time); }
  } catch { /* keep sample data */ }
  setReady(true);
 }, []);
 useEffect(() => { if (ready) { localStorage.setItem(key, JSON.stringify(shifts)); localStorage.setItem(leaveKey, JSON.stringify(leave)); localStorage.setItem("ninjabyte-clock-v1", JSON.stringify({ in: clockedIn, time: clockTime })); } }, [shifts, leave, clockedIn, clockTime, ready]);

 const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
 const dateList = days.map(dateKey);
 const weekShifts = shifts.filter(s => dateList.includes(s.date));
 const totalHours = weekShifts.reduce((sum, s) => { const [h1,m1] = s.start.split(":").map(Number); const [h2,m2] = s.end.split(":").map(Number); return sum + Math.max(0, (h2*60+m2-h1*60-m1)/60); }, 0);
 const published = weekShifts.filter(s => s.status === "Published").length;
 const forecast = Number(demand) || 0;
 const plannedPeople = weekShifts.length;
 const coverage = forecast ? Math.min(100, Math.round(plannedPeople / (forecast * 7) * 100)) : 0;
 const dateLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

 const autoSchedule = () => {
  const generated: Shift[] = [];
  days.forEach((day, i) => {
   const date = dateKey(day);
   const required = Math.max(1, Math.min(4, forecast));
   for (let j = 0; j < required; j++) {
    const employee = employees[(i + j) % employees.length];
    const onLeave = leave.some(l => l.employee === employee && l.date === date && l.status === "Approved");
    const alreadyAssigned = shifts.some(s => s.date === date && s.employee === employee && s.status === "Published");
    if (!onLeave && !alreadyAssigned) generated.push({ id: "AUTO-" + date + "-" + j + "-" + Date.now(), employee, role: roles[(i + j) % roles.length], date, start: j % 2 ? "10:00" : "09:00", end: j % 2 ? "18:00" : "17:00", status: "Draft" });
   }
  });
  setShifts(old => [...old, ...generated]); setNotice(generated.length ? generated.length + " draft shifts suggested. Review them before publishing." : "No new shifts suggested. Existing assignments or approved leave may already cover this week.");
 };
 const saveShift = () => {
  if (!form.date || !form.start || !form.end || form.end <= form.start) { setNotice("Enter a valid date and finish time after the start time."); return; }
  setShifts(old => [...old, { ...form, id: "MAN-" + Date.now(), status: "Draft" }]); setFormOpen(false); setNotice("Shift added as a draft. Publish it when you're ready.");
 };
 const clockAction = () => { const next = !clockedIn; const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); setClockedIn(next); setClockTime(time); setNotice(next ? "Clocked in at " + time + " (demo record)." : "Clocked out at " + time + " (demo record)."); };
 const approveLeave = (id: string) => setLeave(old => old.map(x => x.id === id ? { ...x, status: "Approved" } : x));\n const requestLeave = () => { if (!leaveForm.date || !leaveForm.reason.trim()) return; setLeave(old => [...old, { ...leaveForm, id: "L-" + Date.now(), status: "Pending" }]); setLeaveFormOpen(false); setNotice("Leave request submitted for review (demo)."); };
 const exportRota = () => {
  const rows = [["Date","Employee","Role","Start","Finish","Status"], ...weekShifts.map(s => [s.date,s.employee,s.role,s.start,s.end,s.status])];
  const csv = rows.map(r => r.map(v => '"' + v.replaceAll('"','""') + '"').join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = "ninjabyte-rota.csv"; a.click(); URL.revokeObjectURL(url);
 };

 return <div className="space-y-6">
  <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted-foreground">Workforce / Planning</p><h1 className="text-3xl font-semibold tracking-tight">Rota, time & attendance</h1><p className="mt-1 text-sm text-muted-foreground">Plan shifts, balance coverage and give your team simple time tools.</p></div><div className="flex gap-2"><Button variant="outline" onClick={exportRota}><Download className="mr-2 size-4"/>Export rota</Button><Button onClick={() => setFormOpen(true)}><Plus className="mr-2 size-4"/>Add shift</Button></div></header>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Card><CardContent className="p-4"><div className="flex items-center justify-between text-sm text-muted-foreground">Scheduled shifts <CalendarDays className="size-4"/></div><p className="mt-2 text-2xl font-semibold">{weekShifts.length}</p><p className="text-xs text-muted-foreground">{published} published · {weekShifts.length-published} drafts</p></CardContent></Card>
   <Card><CardContent className="p-4"><div className="flex items-center justify-between text-sm text-muted-foreground">Planned hours <Clock3 className="size-4"/></div><p className="mt-2 text-2xl font-semibold">{totalHours.toFixed(1)}</p><p className="text-xs text-muted-foreground">Across the selected week</p></CardContent></Card>
   <Card><CardContent className="p-4"><div className="flex items-center justify-between text-sm text-muted-foreground">Team members <Users className="size-4"/></div><p className="mt-2 text-2xl font-semibold">{new Set(weekShifts.map(s=>s.employee)).size}</p><p className="text-xs text-muted-foreground">With shifts this week</p></CardContent></Card>
   <Card><CardContent className="p-4"><div className="flex items-center justify-between text-sm text-muted-foreground">Coverage estimate <Activity className="size-4"/></div><p className="mt-2 text-2xl font-semibold">{coverage}%</p><p className="text-xs text-muted-foreground">Based on your demand target</p></CardContent></Card>
  </div>

  <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
   <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><div><CardTitle>Weekly rota</CardTitle><CardDescription>Draft and published shifts for your team.</CardDescription></div><div className="flex gap-1"><Button size="icon" variant="outline" onClick={()=>setWeek(addDays(week,-7))}><ChevronLeft className="size-4"/></Button><Button size="icon" variant="outline" onClick={()=>setWeek(addDays(week,7))}><ChevronRight className="size-4"/></Button></div></div></CardHeader><CardContent><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{days.map(day=>{const date=dateKey(day);const entries=weekShifts.filter(s=>s.date===date);return <div key={date} className="min-h-36 rounded-lg border p-3"><div className="mb-3 text-sm font-semibold">{dateLabel(day)}</div>{entries.length ? <div className="space-y-2">{entries.map(s=><div key={s.id} className="rounded-md bg-muted/60 p-2 text-xs"><div className="font-medium">{s.employee}</div><div className="mt-1 text-muted-foreground">{s.start}–{s.end} · {s.role}</div><Badge className="mt-2" variant={s.status==="Published"?"secondary":"outline"}>{s.status}</Badge>{s.status==="Draft"&&<Button size="sm" className="mt-2 h-7 w-full" onClick={()=>setShifts(old=>old.map(x=>x.id===s.id?{...x,status:"Published"}:x))}>Publish</Button>}</div>)}</div> : <p className="text-xs text-muted-foreground">No shifts planned</p>}</div>})}</div></CardContent></Card>

   <div className="space-y-4">
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="size-5"/>Smart scheduling</CardTitle><CardDescription>Generate a first-pass rota using team rotation and approved leave.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="space-y-1"><Label htmlFor="demand">People needed per day</Label><Input id="demand" type="number" min="1" max="4" value={demand} onChange={e=>setDemand(e.target.value)}/></div><Button className="w-full" onClick={autoSchedule}><WandSparkles className="mr-2 size-4"/>Suggest this week’s shifts</Button><p className="text-xs text-muted-foreground">Demo scheduling logic only — it does not use machine learning, live availability, contracts or working-time rules. Review every suggestion before publishing.</p></CardContent></Card>
    <Card><CardHeader><CardTitle>Demand & labour forecast</CardTitle><CardDescription>Simple planning indicator, not a payroll calculation.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex justify-between text-sm"><span>Target coverage</span><span className="font-medium">{forecast} people / day</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{width:coverage+"%"}}/></div><div className="flex justify-between text-xs text-muted-foreground"><span>Current rota coverage</span><span>{coverage}%</span></div><div className="rounded-lg border p-3 text-sm"><div className="font-medium">Estimated planned labour</div><div className="mt-1 text-xl font-semibold">{totalHours.toFixed(1)} hours</div><p className="mt-1 text-xs text-muted-foreground">Add hourly pay rates and demand data before using this for cost forecasting.</p></div></CardContent></Card>
   </div>
  </div>

  <div className="grid gap-4 lg:grid-cols-2">
   <Card><CardHeader><CardTitle>Employee time clock</CardTitle><CardDescription>Employee-facing clock in/out demo.</CardDescription></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-4"><div><div className="text-sm text-muted-foreground">Current demo status</div><div className="mt-1 flex items-center gap-2 font-semibold">{clockedIn?<Badge>Clocked in</Badge>:<Badge variant="outline">Clocked out</Badge>}{clockTime&&<span className="text-sm text-muted-foreground">Last action {clockTime}</span>}</div><p className="mt-2 text-xs text-muted-foreground">This browser-only record is not an approved timesheet.</p></div><Button onClick={clockAction}>{clockedIn?"Clock out":"Clock in"}</Button></CardContent></Card>
   <Card><CardHeader><div className="flex items-center justify-between gap-2"><div><CardTitle>Leave requests</CardTitle><CardDescription>Employees can request time off for manager review.</CardDescription></div><Button size="sm" variant="outline" onClick={()=>setLeaveFormOpen(v=>!v)}>Request leave</Button></div></CardHeader><CardContent className="space-y-3">{leaveFormOpen&&<div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-3"><div className="space-y-1"><Label>Employee</Label><select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={leaveForm.employee} onChange={e=>setLeaveForm({...leaveForm,employee:e.target.value})}>{employees.map(x=><option key={x}>{x}</option>)}</select></div><div className="space-y-1"><Label>Date</Label><Input type="date" value={leaveForm.date} onChange={e=>setLeaveForm({...leaveForm,date:e.target.value})}/></div><div className="space-y-1"><Label>Reason</Label><Input value={leaveForm.reason} onChange={e=>setLeaveForm({...leaveForm,reason:e.target.value})}/></div><div className="sm:col-span-3"><Button size="sm" onClick={requestLeave}>Submit request</Button></div></div>}{leave.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div><div className="text-sm font-medium">{item.employee}</div><div className="text-xs text-muted-foreground">{item.date} · {item.reason}</div></div><div className="flex items-center gap-2"><Badge variant={item.status==="Approved"?"secondary":"outline"}>{item.status}</Badge>{item.status==="Pending"&&<Button size="sm" variant="outline" onClick={()=>approveLeave(item.id)}><Check className="mr-1 size-3"/>Approve</Button>}</div></div>)}</CardContent></Card>
  </div>

  {formOpen&&<Card><CardHeader><CardTitle>Add a shift</CardTitle><CardDescription>New shifts are saved as drafts.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><div className="space-y-1"><Label>Employee</Label><select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.employee} onChange={e=>setForm({...form,employee:e.target.value})}>{employees.map(x=><option key={x}>{x}</option>)}</select></div><div className="space-y-1"><Label>Role</Label><select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{roles.map(x=><option key={x}>{x}</option>)}</select></div><div className="space-y-1"><Label>Date</Label><Input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></div><div className="space-y-1"><Label>Start</Label><Input type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})}/></div><div className="space-y-1"><Label>Finish</Label><Input type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})}/></div></div><div className="flex gap-2"><Button onClick={saveShift}>Save draft shift</Button><Button variant="outline" onClick={()=>setFormOpen(false)}>Cancel</Button></div></CardContent></Card>}
  {notice&&<div role="status" className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm"><CircleAlert className="size-4 shrink-0"/>{notice}</div>}
  <p className="text-xs text-muted-foreground">Prototype only: rota, leave and clock events are stored in this browser. No push notifications, live payroll integration, GPS verification, employee authentication or statutory working-time checks are connected. Connect a secure backend before using real employee data.</p>
 </div>;
}
