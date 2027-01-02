"use client";
import { useMemo, useState } from "react";

import Link from "next/link";

import { ArrowLeft, ClipboardList, Copy, Download, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { PageGuide } from "../../../_components/page-guide";

const risks = [
  "Potential discrimination or protected-characteristic concern",
  "Grievance, whistleblowing or safeguarding",
  "Health, disability or reasonable-adjustment issue",
  "Potential disciplinary or dismissal outcome",
  "Possible harassment, bullying or retaliation",
];
export function HrbpView() {
  const [topic, T] = useState("Performance concern"),
    [employee, E] = useState("Employee A"),
    [manager, M] = useState("Line Manager"),
    [facts, F] = useState(
      "Objectives have been missed for two consecutive review periods. Expectations and support need to be clarified.",
    ),
    [policy, P] = useState("Performance management policy"),
    [desired, D] = useState("Agree clear expectations, support and a review date."),
    [risk, R] = useState<string[]>([]),
    [result, S] = useState("");
  const plan = useMemo(() => {
    const tasks = [
      [
        "1. Verify facts",
        "Review dated examples, role expectations, previous feedback and relevant records. Separate evidence from assumptions.",
      ],
      [
        "2. Check policy and consistency",
        "Read the applicable policy and contract. Compare how similar cases have been handled without disclosing other employees’ data.",
      ],
      [
        "3. Hear the employee",
        "Arrange a private meeting, explain the concern neutrally, invite their response and consider support or adjustments.",
      ],
      [
        "4. Agree proportionate actions",
        "Set specific expectations, support, owner and realistic timescales. Record the employee’s comments and any disagreement.",
      ],
      [
        "5. Follow up",
        "Share a written summary, confirm review date and monitor progress. Escalate if the issue changes or remains unresolved.",
      ],
    ];
    return (
      "HRBP ACTION PLAN\nTopic: " +
      topic +
      "\nEmployee reference: " +
      employee +
      "\nManager: " +
      manager +
      "\nPolicy to check: " +
      policy +
      "\n\nFACTS PROVIDED\n" +
      facts +
      "\n\nPROPOSED ACTIONS\n" +
      tasks.map((x) => x[0] + "\n" + x[1]).join("\n\n") +
      "\n\nDESIRED OUTCOME\n" +
      desired +
      "\n\nRISK FLAGS\n" +
      (risk.length ? risk.join("; ") : "No risk flag selected — still complete a case-specific review.") +
      "\n\nGovernance: This is a preparation template, not legal advice or an employment decision. Obtain qualified HR/legal review for sensitive or high-risk matters. Give the employee a fair opportunity to respond."
    );
  }, [topic, employee, manager, facts, policy, desired, risk]);
  const toggle = (v: string) => R((old) => (old.includes(v) ? old.filter((x) => x !== v) : [...old, v]));
  const generate = () => S(plan);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result || plan);
      S("Copied action plan to clipboard.\n\n" + (result || plan));
    } catch {
      S(result || plan);
    }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([result || plan], { type: "text/plain" }));
    a.download = "hrbp-action-plan.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-6">
      <header>
        <Link href="/dashboard/hr/ai-workspace" className="text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="mr-1 inline size-4" />
          AI Workspace
        </Link>
        <p className="mt-3 text-sm text-muted-foreground">AI & insights / Manager support</p>
        <h1 className="text-3xl font-semibold">HRBP Agent</h1>
        <p className="text-sm text-muted-foreground">
          Prepare fair, structured manager conversations and follow-up plans.
        </p>
        <Badge variant="outline" className="mt-2">
          Not legal advice
        </Badge>
        <PageGuide />
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Case context</CardTitle>
          <p className="text-sm text-muted-foreground">
            Use a reference or initials. Avoid entering sensitive personal or medical details.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Case type</Label>
              <select
                className="h-9 w-full rounded-md border bg-background px-2"
                value={topic}
                onChange={(e) => T(e.target.value)}
              >
                {[
                  "Performance concern",
                  "Attendance conversation",
                  "Probation review",
                  "Workplace conflict",
                  "Return-to-work planning",
                  "Development conversation",
                  "Conduct concern",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Employee reference</Label>
              <Input value={employee} onChange={(e) => E(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Manager</Label>
              <Input value={manager} onChange={(e) => M(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Policy to check</Label>
              <Input value={policy} onChange={(e) => P(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Facts and context</Label>
            <textarea
              className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
              value={facts}
              onChange={(e) => F(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Desired outcome</Label>
            <Input value={desired} onChange={(e) => D(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5" />
            Risk and escalation check
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Select any issue that may require specialist HR or legal review.
          </p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {risks.map((x) => (
            <label key={x} className="flex items-start gap-2 rounded-md border p-3 text-sm">
              <input type="checkbox" checked={risk.includes(x)} onChange={() => toggle(x)} />
              {x}
            </label>
          ))}
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button onClick={generate}>
          <ClipboardList className="mr-2 size-4" />
          Prepare action plan
        </Button>
        <Button variant="outline" onClick={copy}>
          <Copy className="mr-2 size-4" />
          Copy plan
        </Button>
        <Button variant="outline" onClick={download}>
          <Download className="mr-2 size-4" />
          Download
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Structured manager action plan</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap font-sans text-sm leading-6">
            {result || "Complete the case context and select “Prepare action plan” to generate a structured checklist."}
          </pre>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Do not use an automated tool to decide hiring, discipline, capability, dismissal or other high-impact employment
        outcomes. Check UK employment law, company policy and the employee’s right to respond. Escalate grievances,
        discrimination, whistleblowing, safeguarding and complex health matters to an authorised HR professional.
      </p>
    </div>
  );
}
