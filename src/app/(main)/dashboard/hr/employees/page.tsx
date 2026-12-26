import type { Metadata } from "next";
import { Users } from "lucide-react";
export const metadata: Metadata = { title: "Employees" };
export default function Page(){ return <div className="space-y-3"><div className="flex items-center gap-2"><Users className="size-6"/><h1 className="text-2xl font-semibold">Employees</h1></div><p className="text-sm text-muted-foreground">Employee profiles, contracts, contact details and employment records.</p><div className="rounded-xl border p-6 text-sm text-muted-foreground">Employee directory scaffold. Live records and secure tenant isolation will be added with the database and authentication layer.</div></div>; }
