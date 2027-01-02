"use client";

import { useState } from "react";

import { usePathname } from "next/navigation";

import { CircleHelp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { findModule } from "@/lib/hr/work";

import { useHelperStore } from "./helper/helper-store";
import { usePageHelp } from "./helper/use-page-help";

const ROOT = "/dashboard/hr/";

const GUIDES: Record<string, string[]> = {
  plan: [
    "See what you pay and when your trial ends.",
    "Check how many AI answers are left this month.",
    "Download everything to keep your own copy.",
  ],
  help: ["Choose what your message is about.", "Write what you need.", "We reply by email."],
  employees: [
    "Add each person, or choose Import staff to bring in a whole list.",
    "Edit someone to change their role or manager.",
    "Their leave, pay and documents all link to this list.",
  ],
  recruitment: [
    "Add people who apply.",
    "Move them along: screening, interview, offer.",
    "Choose Hire and their employee record is made for you.",
  ],
  onboarding: [
    "Pick a new starter or leaver.",
    "Use the ready-made checklist for your industry.",
    "Tick off each task as it is done.",
  ],
  performance: ["Agree a goal with someone.", "Update the progress as they go.", "Use it to prepare for their review."],
  leave: [
    "Choose the dates and the type of leave.",
    "Working days are counted for you.",
    "A manager approves or declines it.",
  ],
  rota: [
    "Choose a week and add shifts.",
    "Clashes and booked leave are caught for you.",
    "Publish when it is ready for everyone to see.",
  ],
  shifts: ["Every shift is listed here.", "Edit or cancel one from its row.", "Use the rota for a week at a glance."],
  attendance: [
    "Clock in and out, or type the hours in.",
    "Managers approve them.",
    "Approved hours are ready for payroll.",
  ],
  payroll: [
    "Create a pay run for the period.",
    "Check the figures, then approve it.",
    "Export the file for your payroll software.",
  ],
  "pay-rates": [
    "Set each person's pay and the date it starts.",
    "Add a new rate for a rise. The old one is kept.",
    "Pay runs use the rate that applies.",
  ],
  expenses: ["Add what you spent and why.", "A manager approves it.", "Approved claims are ready to pay back."],
  benefits: ["List what you offer staff.", "Say who can have each one.", "Everyone can see the active ones."],
  "employer-check": [
    "Read what the app found in your records.",
    "Fix the red items first.",
    "Open the official guide if you are unsure.",
  ],
  "cleared-to-work": [
    "Look at the people marked Not cleared first.",
    "Choose Sort out to record the check, or the papers that are missing.",
    "Download the proof if anyone asks for it.",
  ],
  "company-records": [
    "Add your insurance and memberships.",
    "Start with the ones suggested for your industry.",
    "You are reminded before they run out.",
  ],
  "visa-status": [
    "Record the check for each person.",
    "Add the date their permission ends, if it does.",
    "You are warned before it runs out.",
  ],
  documents: ["Choose the person and type of document.", "Upload the file.", "Add an expiry date to be reminded."],
  policies: [
    "Write or paste a policy.",
    "Keep it as a draft until it is ready.",
    "Publish it so everyone can read it.",
  ],
  invoices: [
    "Add your business details and logo once.",
    "Choose a customer and what you are charging for.",
    "Issue it, send it, then record the payment.",
  ],
  proposals: [
    "Pick a template for your kind of work.",
    "Add the price. The app can work it out for you.",
    "Send it. When they say yes, turn it into an invoice.",
  ],
  "org-chart": [
    "Set each person's line manager on the Employees page.",
    "The chart draws itself.",
    "Open or close a team with its arrow.",
  ],
  surveys: [
    "Pick a ready-made survey and open it.",
    "People answer without their names.",
    "Close it to see scores and what to fix first.",
  ],
  "pay-review": [
    "Set a rise for everyone.",
    "Change it for anyone in the list and watch the cost.",
    "Apply it when you are happy. Nothing changes before that.",
  ],
  "workforce-plan": [
    "Add the roles you may need.",
    "Switch between the three plans.",
    "Compare the cost before you hire.",
  ],
  "cash-flow": ["Enter what is in the bank.", "Check the wages and pay day.", "Look for weeks that go below zero."],
  "talent-grid": [
    "Add a talent review for each person.",
    "They appear in one of nine boxes.",
    "Use the idea in each box to plan what to do.",
  ],
  "skills-map": [
    "Record what people can do.",
    "Look for skills only one person has.",
    "See who fits your open opportunities.",
  ],
  "ai-agents": [
    "See what each agent has ready.",
    "Read the email and change anything you like.",
    "Press send, or put it off for now.",
  ],
  "ai-settings": [
    "Paste an API key from any AI company on the list.",
    "Choose what each role may ask about.",
    "Check the activity list to see what was blocked.",
  ],
  integrations: ["Pick a service.", "Follow its three short steps.", "It is tested, then switched on."],
  customers: [
    "Add each customer once.",
    "Choose them on projects, proposals and invoices.",
    "Their details fill in by themselves.",
  ],
};

function getSteps(pathname: string): string[] | null {
  if (!pathname.startsWith(ROOT)) return null;
  // Only the main page of each section has a guide.
  const [section, module, ...rest] = pathname.slice(ROOT.length).split("/");
  if (section === "work" && rest.length === 0) return findModule(module)?.steps ?? null;
  return module ? null : (GUIDES[section] ?? null);
}

/** Three plain steps for the page someone is on, kept out of the way until they ask. */
export function PageGuide() {
  const pathname = usePathname();
  const steps = getSteps(pathname);
  const help = usePageHelp();
  const callHelper = useHelperStore((store) => store.setOpen);
  const [open, setOpen] = useState(false);

  // Where the demo has a helper for the page, this button brings it back.
  if (help) {
    return (
      <div className="w-full">
        <Button size="sm" variant="ghost" className="-ml-2" onClick={() => callHelper(true)}>
          <CircleHelp data-icon="inline-start" />
          How does this page work?
        </Button>
      </div>
    );
  }

  if (!steps) return null;
  return (
    <div className="flex w-full flex-col items-start gap-3">
      <Button size="sm" variant="ghost" className="-ml-2" aria-expanded={open} onClick={() => setOpen(!open)}>
        <CircleHelp data-icon="inline-start" />
        {open ? "Hide the steps" : "How does this page work?"}
      </Button>
      {open && (
        <ol className="grid w-full gap-3 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step} className="bg-muted flex gap-3 rounded-lg p-3 text-sm">
              <span className="font-semibold">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
