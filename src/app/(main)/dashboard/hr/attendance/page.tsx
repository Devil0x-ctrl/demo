"use client";

import { useMemo, useState } from "react";
import { Clock3, Send, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Entry = { id:number; employee:string; date:string; start:string; end:string; breakMinutes:number; location:string; task:string; notes:string; hours:number; status:"Draft"|"Submitted" };
const initial:Entry[] = [
 {id:1,employee:"Amelia Carter",date:"2026-12-21",start:"09:00",end:"17:00",breakMinutes:30,location:"London office",task:"People operations",notes:"Weekly HR administration",hours:7.5,status:"Submitted"},
 {id:2,employee:"Noah Williams",date:"2026-12-22",start:"08:00",end:"16:30",breakMinutes:30,location:"Warehouse",task:"Goods-in shift",notes:"Standard shift",hours:8,status:"Submitted"},
 {id:3,employee:"Olivia Patel",date:"2026-12-23",start:"10:00",end:"15:00",breakMinutes:0,location:"Retail branch",task:"Shop floor",notes:"Cover shift",hours:5,status:"Draft"}
];
function calculate(start:string,end:string,breakMins:number){if(!start||!end)return 0;const [sh,sm]=start.split(":").map(Number);const [eh,em]=end.split(":").map(Number);let mins=eh*60+em-sh*60-sm;if(mins<0)mins+=1440;return Math.max(0,mins-breakMins)/60;}
export default function Page(){
 const [entries,setEntries]=useState(initial),[employee,setEmployee]=useState("Amelia Carter"),[date,setDate]=useState("2026-12-28"),[start,setStart]=useState("09:00"),[end,setEnd]=useState("17:00"),[breakMins,setBreakMins]=useState("30"),[location,setLocation]=useState("London office"),[task,setTask]=useState(""),[notes,setNotes]=useState(""),[message,setMessage]=useState("");
 const hours=useMemo(()=>calculate(start,end,Number(breakMins)||0),[start,end,breakMins]);
 const save=(status:Entry["status"])=>{const b=Number(breakMins);if(!employee||!date||!start||!end||!task.trim()||!Number.isFinite(b)||b<0||b>720||hours<=0){setMessage("Complete all required fields and check the shift times and break length.");return;}setEntries(old=>[{id:Date.now(),employee,date,start,end,breakMinutes:b,location,task:task.trim(),notes:notes.trim(),hours:Math.round(hours*100)/100,status},...old]);setMessage(status==="Submitted"?"Submitted for manager approval.":"Draft saved in this demo session.");setTask("");setNotes("");};
 const total=entries.reduce((n,e)=>n+e.hours,0);
 return <div className="flex flex-col gap-6">
 <header><p className="text-sm text-muted-foreground">Workforce management / Time capture</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Timesheets & attendance</h1><p className="mt-1 text-sm text-muted-foreground">Employees record their shifts and managers review hours before payroll preparation.</p></header>
 <section className="grid gap-4 sm:grid-cols-3"><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Hours recorded</p><p className="mt-2 text-2xl font-semibold">{total.toFixed(2)} hrs</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Submitted for approval</p><p className="mt-2 text-2xl font-semibold">{entries.filter(e=>e.status==="Submitted").length}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Employees in register</p><p className="mt-2 text-2xl font-semibold">{new Set(entries.map(e=>e.employee)).size}</p></CardContent></Card></section>
 <Card><CardHeader><CardTitle className="flex items-center gap-2"><Clock3 className="size-5"/>Add a timesheet entry</CardTitle><p className="text-sm text-muted-foreground">Enter one shift per record. Overnight shifts are supported.</p></CardHeader><CardContent className="space-y-4">
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
 <div className="space-y-2"><Label htmlFor="employee">Employee *</Label><select id="employee" value={employee} onChange={e=>setEmployee(e.target.value)} className="h-9 w-full rounded-lg border bg-background px-3 text-sm"><option>Amelia Carter</option><option>Noah Williams</option><option>Olivia Patel</option><option>George Thompson</option></select></div>
 <div className="space-y-2"><Label htmlFor="date">Shift date *</Label><Input id="date" type="date" value={date} onChange={e=>setDate(e.target.value)}/></div>
 <div className="space-y-2"><Label htmlFor="location">Work location</Label><Input id="location" value={location} onChange={e=>setLocation(e.target.value)} placeholder="Office, site or remote"/></div>
 <div className="space-y-2"><Label htmlFor="start">Start time *</Label><Input id="start" type="time" value={start} onChange={e=>setStart(e.target.value)}/></div>
 <div className="space-y-2"><Label htmlFor="end">Finish time *</Label><Input id="end" type="time" value={end} onChange={e=>setEnd(e.target.value)}/></div>
 <div className="space-y-2"><Label htmlFor="break">Unpaid break (minutes)</Label><Input id="break" type="number" min="0" max="720" value={breakMins} onChange={e=>setBreakMins(e.target.value)}/></div>
 <div className="space-y-2 sm:col-span-2 lg:col-span-3"><Label htmlFor="task">Department, client or task *</Label><Input id="task" value={task} onChange={e=>setTask(e.target.value)} placeholder="e.g. Warehouse picking, reception, client project"/></div>
 <div className="space-y-2 sm:col-span-2 lg:col-span-3"><Label htmlFor="notes">Work notes / handover</Label><Textarea id="notes" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Work completed, issues, travel or handover details..."/></div>
 </div>
 <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-4"><div><p className="text-xs text-muted-foreground">Calculated working time (elapsed less unpaid break)</p><p className="text-2xl font-semibold tabular-nums">{hours.toFixed(2)} hours</p></div><div className="flex gap-2"><Button variant="outline" onClick={()=>save("Draft")}>Save draft</Button><Button onClick={()=>save("Submitted")}><Send className="mr-2 size-4"/>Submit for approval</Button></div></div>{message&&<p role="status" className="text-sm text-muted-foreground">{message}</p>}
 </CardContent></Card>
 <Card><CardHeader><CardTitle>Timesheet register</CardTitle><p className="text-sm text-muted-foreground">Submitted entries are ready for manager review in this prototype.</p></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-3">Employee / date</th><th className="pb-3">Start–finish</th><th className="pb-3">Break</th><th className="pb-3">Task / location</th><th className="pb-3">Hours</th><th className="pb-3">Status</th></tr></thead><tbody>{entries.map(e=><tr key={e.id} className="border-b last:border-0"><td className="py-3 font-medium">{e.employee}<div className="text-xs text-muted-foreground">{e.date}</div></td><td className="py-3">{e.start} – {e.end}</td><td className="py-3">{e.breakMinutes} min</td><td className="py-3">{e.task}<div className="text-xs text-muted-foreground">{e.location}{e.notes?" · "+e.notes:""}</div></td><td className="py-3 font-medium">{e.hours.toFixed(2)}</td><td className="py-3"><Badge variant={e.status==="Submitted"?"secondary":"outline"}>{e.status}</Badge></td></tr>)}</tbody></table></div></CardContent></Card>
 <div className="rounded-lg border p-4 text-xs text-muted-foreground"><p className="mb-1 flex items-center gap-2 font-medium text-foreground"><Users className="size-4"/>Production workflow</p>Employee enters or clocks a shift → system calculates hours minus unpaid breaks → employee submits weekly timesheet → manager approves or returns it with a reason → approved hours feed payroll preparation. This demo stores entries only in browser memory. Supabase persistence, authentication, employee self-service, manager permissions, audit logs, clock-device integration and payroll export still need implementation and testing. Working-time compliance must account for applicable rules, age, contract and opt-outs.</div>
 </div>;
}