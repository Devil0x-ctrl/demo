"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, FileCheck2, Plus, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Permission = "British / Irish" | "Settled status" | "Pre-settled status" | "Graduate" | "Skilled Worker" | "Student" | "Dependant" | "Other";
type Person = { id: string; name: string; role: string; permission: Permission; shareCodeChecked: boolean; checkDate: string; expiry: string; notes: string };
const today = new Date();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dateIn = (days: number) => { const d = new Date(today); d.setDate(d.getDate() + days); return iso(d); };
const seed: Person[] = [
  { id: "EMP-001", name: "Amelia Carter", role: "People Operations Manager", permission: "British / Irish", shareCodeChecked: false, checkDate: "2026-06-12", expiry: "", notes: "Example record. British/Irish citizen." },
  { id: "EMP-002", name: "Noah Williams", role: "Warehouse Associate", permission: "Graduate", shareCodeChecked: true, checkDate: "2026-09-01", expiry: dateIn(42), notes: "Example time-limited permission." },
  { id: "EMP-003", name: "Olivia Patel", role: "Retail Assistant", permission: "Student", shareCodeChecked: true, checkDate: "2026-11-18", expiry: dateIn(210), notes: "Check any work restrictions and term-time limits separately." },
  { id: "EMP-004", name: "George Thompson", role: "Finance Officer", permission: "Skilled Worker", shareCodeChecked: true, checkDate: "2026-10-05", expiry: dateIn(370), notes: "Example sponsored worker record." },
  { id: "EMP-005", name: "Mia Evans", role: "Finance Assistant", permission: "Settled status", shareCodeChecked: true, checkDate: "2026-08-20", expiry: "", notes: "Digital status checked in this example." },
];
function daysUntil(value: string) { if (!value) return null; return Math.ceil((new Date(value + "T23:59:59").getTime() - new Date().getTime()) / 86400000); }
function status(p: Person) {
  if (p.permission === "British / Irish") return { label: "No time limit", tone: "secondary" as const, days: null };
  if (p.permission === "Settled status") return { label: "No time limit", tone: "secondary" as const, days: null };
  if (!p.expiry) return { label: "Expiry not recorded", tone: "outline" as const, days: null };
  const days = daysUntil(p.expiry);
  if (days !== null && days < 0) return { label: "Expired — urgent review", tone: "destructive" as const, days };
  if (days !== null && days <= 30) return { label: "Expires within 30 days", tone: "destructive" as const, days };
  if (days !== null && days <= 90) return { label: "Expires within 90 days", tone: "outline" as const, days };
  return { label: "Date recorded", tone: "secondary" as const, days };
}
export default function Page() {
  const [rows, setRows] = useState<Person[]>(seed);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<Person>({ id: "", name: "", role: "", permission: "Graduate", shareCodeChecked: false, checkDate: iso(today), expiry: "", notes: "" });
  useEffect(() => { try { const saved = localStorage.getItem("uk-hr-rtw-demo-v1"); if (saved) setRows(JSON.parse(saved)); } catch { /* retain sample rows */ } setReady(true); }, []);
  useEffect(() => { if (ready) localStorage.setItem("uk-hr-rtw-demo-v1", JSON.stringify(rows)); }, [rows, ready]);
  const visible = useMemo(() => rows.filter(p => (p.name + " " + p.role + " " + p.permission).toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const counts = useMemo(() => ({ urgent: rows.filter(p => { const s = status(p); return s.days !== null && s.days <= 30; }).length, soon: rows.filter(p => { const s = status(p); return s.days !== null && s.days > 30 && s.days <= 90; }).length, unchecked: rows.filter(p => !p.shareCodeChecked && !["British / Irish"].includes(p.permission)).length, total: rows.length }), [rows]);
  const save = () => {
    if (!form.name.trim() || !form.role.trim()) { setNotice("Add the employee name and job title."); return; }
    if (!["British / Irish", "Settled status"].includes(form.permission) && !form.expiry) { setNotice("Add the permission expiry date, or select a status with no time limit."); return; }
    const item = { ...form, id: form.id || "RTW-" + Date.now() };
    setRows(old => form.id ? old.map(p => p.id === form.id ? item : p) : [item, ...old]);
    setForm({ id: "", name: "", role: "", permission: "Graduate", shareCodeChecked: false, checkDate: iso(new Date()), expiry: "", notes: "" });
    setShowForm(false); setNotice("Demo record saved in this browser only.");
  };
  const edit = (p: Person) => { setForm(p); setShowForm(true); };
  const toggleChecked = (p: Person) => setRows(old => old.map(x => x.id === p.id ? { ...x, shareCodeChecked: !x.shareCodeChecked, checkDate: iso(new Date()) } : x));
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-muted-foreground">People & compliance / UK right to work</p><h1 className="mt-1 text-3xl font-semibold">Visa & right-to-work status</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Track permission dates, check records and follow-up actions. A visa expiry date is not a substitute for a compliant right-to-work check.</p></div><Button onClick={() => { setForm({ id: "", name: "", role: "", permission: "Graduate", shareCodeChecked: false, checkDate: iso(new Date()), expiry: "", notes: "" }); setShowForm(true); }}><Plus className="mr-2 size-4"/>Add record</Button></header>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:"Employees tracked",value:counts.total,icon:ShieldCheck},{label:"Urgent · 30 days",value:counts.urgent,icon:AlertTriangle},{label:"Expiring · 31–90 days",value:counts.soon,icon:CalendarClock},{label:"Check not recorded",value:counts.unchecked,icon:FileCheck2}].map(k=><Card key={k.label}><CardContent className="flex items-center justify-between p-4"><div><p className="text-sm text-muted-foreground">{k.label}</p><p className="mt-1 text-2xl font-semibold">{k.value}</p></div><k.icon className="size-5 text-muted-foreground"/></CardContent></Card>)}
    </div>
    {showForm && <Card><CardHeader><CardTitle>{form.id ? "Edit right-to-work record" : "Add right-to-work record"}</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1"><Label>Employee name</Label><Input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
        <div className="space-y-1"><Label>Job title</Label><Input value={form.role} onChange={e=>setForm({...form,role:e.target.value})}/></div>
        <div className="space-y-1"><Label>Immigration / nationality route</Label><select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.permission} onChange={e=>setForm({...form,permission:e.target.value as Permission})}>{["British / Irish","Settled status","Pre-settled status","Graduate","Skilled Worker","Student","Dependant","Other"].map(x=><option key={x}>{x}</option>)}</select></div>
        <div className="space-y-1"><Label>Permission expiry date</Label><Input type="date" value={form.expiry} disabled={["British / Irish","Settled status"].includes(form.permission)} onChange={e=>setForm({...form,expiry:e.target.value})}/></div>
        <div className="space-y-1"><Label>Last check date</Label><Input type="date" value={form.checkDate} onChange={e=>setForm({...form,checkDate:e.target.value})}/></div>
        <div className="space-y-1"><Label>Notes (no sensitive details)</Label><Input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Follow-up reminder or reference"/></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.shareCodeChecked} onChange={e=>setForm({...form,shareCodeChecked:e.target.checked})}/>Online right-to-work check completed and evidence retained</label>
      <div className="flex gap-2"><Button onClick={save}>Save record</Button><Button variant="outline" onClick={()=>setShowForm(false)}>Cancel</Button></div>
      <p className="text-xs text-muted-foreground">Only record that a check was completed and its date. Do not store share codes, passport numbers or identity-document images in this demo.</p>
    </CardContent></Card>}
    <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><div><CardTitle>Employee permission register</CardTitle><p className="text-sm text-muted-foreground">Select a record to update dates or mark a check as completed.</p></div><div className="relative"><Search className="absolute left-2 top-2.5 size-4 text-muted-foreground"/><Input className="pl-8" placeholder="Search employees" value={query} onChange={e=>setQuery(e.target.value)}/></div></div></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-3">Employee</th><th className="pb-3">Permission route</th><th className="pb-3">Expiry</th><th className="pb-3">Reminder status</th><th className="pb-3">Last check</th><th className="pb-3">Evidence</th><th className="pb-3"/></tr></thead><tbody>{visible.map(p=>{const s=status(p);return <tr key={p.id} className="border-b last:border-0"><td className="py-3 font-medium">{p.name}<div className="text-xs text-muted-foreground">{p.role} · {p.id}</div></td><td>{p.permission}</td><td>{p.expiry || "No time limit recorded"}</td><td><Badge variant={s.tone}>{s.label}</Badge>{s.days!==null&&s.days>=0&&s.days<=90?<div className="mt-1 text-xs text-muted-foreground">{s.days} days remaining</div>:null}</td><td>{p.checkDate || "Not recorded"}</td><td><Badge variant={p.shareCodeChecked?"secondary":"outline"}>{p.shareCodeChecked?"Check recorded":"Needs review"}</Badge></td><td><div className="flex gap-1"><Button size="sm" variant="outline" onClick={()=>edit(p)}>Edit</Button><Button size="sm" variant="ghost" onClick={()=>toggleChecked(p)}>{p.shareCodeChecked?"Unmark":"Mark checked"}</Button></div></td></tr>})}</tbody></table></div>{notice&&<p role="status" className="mt-3 text-xs text-muted-foreground">{notice}</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>How the reminder logic works</CardTitle></CardHeader><CardContent className="grid gap-3 text-sm md:grid-cols-2"><div className="rounded-lg border p-3"><p className="font-medium text-destructive">Expired or within 30 days</p><p className="mt-1 text-muted-foreground">Flag as urgent and prompt an authorised HR user to verify the employee’s current permission and take appropriate action before relying on the record.</p></div><div className="rounded-lg border p-3"><p className="font-medium">31–90 days remaining</p><p className="mt-1 text-muted-foreground">Show a planned follow-up window so HR can contact the employee and arrange a fresh check when appropriate.</p></div><div className="rounded-lg border p-3"><p className="font-medium">British / Irish or settled status</p><p className="mt-1 text-muted-foreground">No time-limited permission expiry is expected, but the employer must still complete and retain the correct right-to-work check evidence.</p></div><div className="rounded-lg border p-3"><p className="font-medium">Student / time-limited permission</p><p className="mt-1 text-muted-foreground">Check the actual conditions and restrictions shown by the Home Office service. Do not infer permitted working hours or sponsorship rights from the visa category alone.</p></div></CardContent></Card>
    <div className="rounded-lg border p-4 text-xs text-muted-foreground"><p className="mb-1 flex items-center gap-2 font-medium text-foreground"><CheckCircle2 className="size-4"/>Compliance and data warning</p>This is a local-browser prototype with fictional sample people. It does not contact the Home Office, validate immigration status, perform a statutory right-to-work check, send reminders or create a statutory excuse. For live use, integrate an authorised identity/right-to-work provider, restrict access to HR roles, retain prescribed evidence securely, maintain an audit log and review current Home Office employer guidance. Immigration and right-to-work information is sensitive personal data; collect only what is necessary and set retention rules.</div>
  </div>;
}
