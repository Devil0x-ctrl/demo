import type { Metadata } from "next";
import { Clock3 } from "lucide-react";
export const metadata: Metadata = { title: "Attendance" };
export default function Page(){ return <div className="space-y-3"><div className="flex items-center gap-2"><Clock3 className="size-6"/><h1 className="text-2xl font-semibold">Attendance</h1></div><p className="text-sm text-muted-foreground">Clock-ins, clock-outs, breaks, absences and working-time records.</p><div className="rounded-xl border p-6 text-sm text-muted-foreground">Attendance scaffold. Timesheet capture and approvals will be added next.</div></div>; }
