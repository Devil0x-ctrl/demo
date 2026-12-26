import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
export const metadata: Metadata = { title: "UK HR Policies" };
export default function Page(){ return <div className="space-y-3"><div className="flex items-center gap-2"><ClipboardCheck className="size-6"/><h1 className="text-2xl font-semibold">UK HR policies</h1></div><p className="text-sm text-muted-foreground">A policy library linked to official UK employment and HMRC guidance.</p><div className="rounded-xl border p-6 text-sm text-muted-foreground">Policies will be versioned by effective date and jurisdiction. Verify statutory rules against official guidance before use.</div></div>; }
