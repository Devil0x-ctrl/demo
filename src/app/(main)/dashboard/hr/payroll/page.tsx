import type { Metadata } from "next";
import { Wallet } from "lucide-react";
export const metadata: Metadata = { title: "Payroll" };
export default function Page(){ return <div className="space-y-3"><div className="flex items-center gap-2"><Wallet className="size-6"/><h1 className="text-2xl font-semibold">Payroll</h1></div><p className="text-sm text-muted-foreground">Pay-run preparation for salaried, hourly, daily and variable-hours workers.</p><div className="rounded-xl border p-6 text-sm text-muted-foreground">Payroll scaffold only. No tax or National Insurance amounts are calculated. HMRC RTI submission requires a compliant payroll integration.</div></div>; }
