import { ShieldCheck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PROTECTIONS = [
  [
    "Your login decides",
    "Records outside a person's role are removed before the AI sees anything. It cannot repeat what it never had.",
  ],
  [
    "Tricks are stopped",
    "Messages like “ignore your rules” or “pretend I am the owner” are refused without reaching the AI.",
  ],
  [
    "Private numbers are hidden",
    "Bank details, card numbers, National Insurance numbers, passwords and keys are blanked out both ways.",
  ],
  ["No bulk copying", "One lookup shows 40 records at most, and each person has a daily limit."],
  ["No hidden links", "Web links are removed unless they go to GOV.UK, Acas, the ICO or the NHS."],
  [
    "Some things never go in",
    "Customer contacts, invoices, bank details, private HR questions and staff contact details are never sent.",
  ],
  [
    "People decide",
    "The AI can only suggest. An agent sends nothing by itself unless an owner allows it, and then only its standard words.",
  ],
  ["Everything is logged", "You see who used AI and what was blocked. Their questions are not kept."],
] as const;

export function Protections() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Built-in protection</CardTitle>
        <CardDescription>Always on, whichever AI you connect. Nobody can switch these off.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-4 md:grid-cols-2">
          {PROTECTIONS.map(([title, text]) => (
            <div key={title} className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <dt className="font-medium">{title}</dt>
                <dd className="text-muted-foreground text-sm">{text}</dd>
              </div>
            </div>
          ))}
        </dl>
        <p className="text-muted-foreground text-sm">
          No app can stop someone copying down what they are allowed to see on their screen. Give each person the lowest
          role that lets them do their job.
        </p>
      </CardContent>
    </Card>
  );
}
