"use client";

import { useId, useState } from "react";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import type { PortalAction, PortalRepair, TradePortal } from "@/lib/hr/lettings/portal";

import { Problem, RunButton, useRun } from "./act-button";
import { Facts, Section } from "./portal-parts";
import { RepairCard } from "./repair-card";

type Step = "quote" | "book" | "done";

const STEPS: Record<Step, { title: string; label: string; button: string }> = {
  quote: { title: "Send your price", label: "Your price in pounds, with VAT if you charge it", button: "Send price" },
  book: { title: "Book the visit", label: "When will you go?", button: "Book it" },
  done: { title: "Finish the job", label: "Final cost in pounds, with VAT if you charge it", button: "Mark as done" },
};

function StepForm({ repair, step }: Readonly<{ repair: PortalRepair; step: Step }>) {
  const { run, isBusy, error, setError } = useRun();
  const [value, setValue] = useState(() =>
    step === "book" ? String(repair.visit_on ?? "") : step === "done" ? String(repair.quote ?? "") : "",
  );
  const [message, setMessage] = useState("");
  const id = useId();
  const { title, label, button } = STEPS[step];
  return (
    <form
      className="flex flex-col gap-4 rounded-2xl border p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!value) {
          setError(step === "book" ? "Choose a date." : "Enter an amount.");
          return;
        }
        const answer = step === "book" ? { date: value, message } : { amount: Number(value), message };
        if (await run(step satisfies PortalAction, repair.id, answer)) setMessage("");
      }}
    >
      <h3 className="text-lg font-semibold">{title}</h3>
      <Field>
        <FieldLabel htmlFor={`${id}-value`}>{label}</FieldLabel>
        <Input
          id={`${id}-value`}
          className="max-w-56"
          type={step === "book" ? "date" : "number"}
          min={step === "book" ? todayKey() : 0}
          step={step === "book" ? undefined : 0.01}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        {step === "done" && <FieldDescription>Please send your invoice to the office as well.</FieldDescription>}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-message`}>{step === "done" ? "What did you do?" : "Anything to add?"}</FieldLabel>
        <Textarea
          id={`${id}-message`}
          maxLength={1800}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </Field>
      <Problem text={error} />
      <RunButton type="submit" className="self-start" isBusy={isBusy}>
        {button}
      </RunButton>
    </form>
  );
}

export function TradeView({ portal }: Readonly<{ portal: TradePortal }>) {
  const { repair } = portal;
  const isOver = ["done", "completed"].includes(repair.status);
  const steps: Step[] = repair.quote ? ["book", "done", "quote"] : ["quote", "book", "done"];
  const facts: [string, string][] = [["Address", portal.address]];
  if (repair.reported_by) facts.push(["Who lives there", String(repair.reported_by)]);
  if (repair.phone) facts.push(["Phone", String(repair.phone)]);
  if (repair.access) facts.push(["Getting in", String(repair.access)]);
  if (repair.fix_by) facts.push(["Fix by", formatDate(String(repair.fix_by))]);
  if (repair.visit_on) facts.push(["Visit booked", formatDate(String(repair.visit_on))]);
  if (repair.quote) facts.push(["Your price", formatMoney(Number(repair.quote))]);
  if (repair.cost) facts.push(["Final cost", formatMoney(Number(repair.cost))]);

  return (
    <>
      <Facts rows={facts} />
      {repair.job_details && <p className="text-lg break-words whitespace-pre-line">{String(repair.job_details)}</p>}
      {repair.photos && repair.photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...new Set(repair.photos)].map((photo, index) => (
            <li key={photo}>
              <a href={photo} download={`job-photo-${index + 1}.jpg`}>
                {/* biome-ignore lint/performance/noImgElement: a private photo sent inside the page */}
                <img
                  src={photo}
                  alt={`From the tenant, ${index + 1}`}
                  className="aspect-square w-full rounded-xl object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
      <Section title="The job">
        <RepairCard repair={repair} reader="trade">
          {isOver ? (
            <p className="text-lg font-medium">Thank you. This job is finished.</p>
          ) : repair.waiting_for_landlord ? (
            <>
              <p className="text-lg font-medium">Please wait. The landlord has to agree your price first.</p>
              <StepForm key="quote" repair={repair} step="quote" />
            </>
          ) : (
            steps.map((step) => (
              <StepForm key={`${step}${repair.quote}${repair.visit_on}`} repair={repair} step={step} />
            ))
          )}
        </RepairCard>
      </Section>
    </>
  );
}
