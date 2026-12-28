"use client";

import { useId, useState } from "react";

import {
  ArrowLeft,
  CircleHelp,
  CloudRain,
  Droplets,
  Flame,
  LockKeyhole,
  type LucideIcon,
  Refrigerator,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MAX_PHOTOS } from "@/lib/hr/lettings/portal";
import { REPAIR_GUIDE, type RepairArea, type RepairProblem } from "@/lib/hr/lettings/repair-guide";

import { Problem, RunButton, useRun } from "./act-button";
import { shrinkPhoto } from "./shrink-photo";

const ICONS: Record<string, LucideIcon> = {
  heating: Flame,
  plumbing: Droplets,
  electrical: Zap,
  damp: CloudRain,
  appliance: Refrigerator,
  security: LockKeyhole,
  other: CircleHelp,
};

const PROMISE = {
  emergency: "We treat this as an emergency.",
  urgent: "We aim to fix this within a week.",
  routine: "We aim to fix this within four weeks.",
};

const choice = "h-auto min-h-16 min-w-0 justify-start gap-3 p-4 text-left text-base whitespace-normal";

export function ReportForm({ phone, onClose }: Readonly<{ phone: string | null; onClose: () => void }>) {
  const { run, isBusy, error, setError } = useRun();
  const [area, setArea] = useState<RepairArea | null>(null);
  const [problem, setProblem] = useState<RepairProblem | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [number, setNumber] = useState("");
  const [access, setAccess] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isReading, setIsReading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const id = useId();

  const back = () => {
    setError(null);
    if (isReady && problem && (problem.tips || problem.danger)) setIsReady(false);
    else if (problem) {
      setProblem(null);
      setIsReady(false);
    } else if (area) setArea(null);
    else onClose();
  };
  const choose = (next: RepairProblem) => {
    setProblem(next);
    setTitle(next.id === "other" ? "" : next.title);
    setIsReady(!next.tips && !next.danger);
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    setIsReading(true);
    setError(null);
    try {
      const added = await Promise.all([...files].slice(0, MAX_PHOTOS - photos.length).map(shrinkPhoto));
      setPhotos((previous) => [...new Set([...previous, ...added])].slice(0, MAX_PHOTOS));
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : "This photo could not be opened.");
    }
    setIsReading(false);
  };

  if (isSent && problem) {
    return (
      <div className="flex flex-col items-start gap-4" role="status">
        <h2 className="text-2xl font-semibold tracking-tight">Thank you. We have your report.</h2>
        <p>{PROMISE[problem.priority]} You can follow it below, and we will reply here.</p>
        {problem.priority === "emergency" && phone && (
          <p className="font-medium">
            Please also call us now on <a href={`tel:${phone}`}>{phone}</a>.
          </p>
        )}
        <Button size="lg" variant="outline" onClick={onClose}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Button variant="ghost" className="-ml-2 self-start" onClick={back}>
        <ArrowLeft data-icon="inline-start" />
        Back
      </Button>
      {!area && (
        <>
          <h2 className="text-2xl font-semibold tracking-tight">What needs fixing?</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {REPAIR_GUIDE.map((item) => {
              const Icon = ICONS[item.kind] ?? CircleHelp;
              return (
                <Button key={item.kind} variant="outline" className={choice} onClick={() => setArea(item)}>
                  <Icon className="size-6" aria-hidden="true" />
                  {item.title}
                </Button>
              );
            })}
          </div>
        </>
      )}
      {area && !problem && (
        <>
          <h2 className="text-2xl font-semibold tracking-tight">{area.title}: what is wrong?</h2>
          <div className="flex flex-col gap-3">
            {area.problems.map((item) => (
              <Button key={item.id} variant="outline" className={choice} onClick={() => choose(item)}>
                {item.title}
              </Button>
            ))}
          </div>
        </>
      )}
      {problem && !isReady && (
        <>
          <h2 className="text-2xl font-semibold tracking-tight">{problem.title}</h2>
          {problem.danger && (
            <p
              role="alert"
              className="border-destructive flex items-start gap-3 rounded-xl border-2 p-4 text-lg font-medium"
            >
              <TriangleAlert className="text-destructive mt-1 size-5 shrink-0" aria-hidden="true" />
              {problem.danger}
            </p>
          )}
          {problem.tips && (
            <div className="flex flex-col gap-2">
              <p>Only if it is safe, try this first:</p>
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {problem.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={() => setIsReady(true)}>
              {problem.danger ? "I am safe. Report it" : "Report it"}
            </Button>
            {!problem.danger && (
              <Button size="lg" variant="outline" onClick={onClose}>
                That fixed it
              </Button>
            )}
          </div>
        </>
      )}
      {area && problem && isReady && (
        <form
          className="flex flex-col gap-5"
          onSubmit={async (event) => {
            event.preventDefault();
            const sent = await run("report", null, {
              title,
              kind: area.kind,
              priority: problem.priority,
              message,
              phone: number,
              access,
              photos,
            });
            if (sent) setIsSent(true);
          }}
        >
          <h2 className="text-2xl font-semibold tracking-tight">Tell us a little more</h2>
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>What is wrong?</FieldLabel>
            <Input
              id={`${id}-title`}
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-message`}>Which room, when did it start, and any make or model</FieldLabel>
            <Textarea
              id={`${id}-message`}
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-photos`}>Photos</FieldLabel>
            <Input
              id={`${id}-photos`}
              type="file"
              accept="image/*"
              multiple
              disabled={photos.length >= MAX_PHOTOS || isReading}
              onChange={(event) => {
                void addPhotos(event.target.files);
                event.target.value = "";
              }}
            />
            <FieldDescription>
              {isReading
                ? "Getting your photos ready…"
                : `Up to ${MAX_PHOTOS}. They help us send the right person first time.`}
            </FieldDescription>
          </Field>
          {photos.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {photos.map((photo, index) => (
                <li key={photo} className="relative">
                  {/* biome-ignore lint/performance/noImgElement: the photo is only in this browser so far */}
                  <img src={photo} alt={`Your upload ${index + 1}`} className="size-24 rounded-xl object-cover" />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="secondary"
                    className="absolute -top-2 -right-2"
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => setPhotos(photos.filter((item) => item !== photo))}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={`${id}-phone`}>Best phone number</FieldLabel>
              <Input
                id={`${id}-phone`}
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={number}
                onChange={(event) => setNumber(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-access`}>When can someone come in?</FieldLabel>
              <Input
                id={`${id}-access`}
                maxLength={300}
                placeholder="Such as: any weekday after 4pm"
                value={access}
                onChange={(event) => setAccess(event.target.value)}
              />
            </Field>
          </div>
          <Problem text={error} />
          <RunButton type="submit" className="self-start" isBusy={isBusy} disabled={isReading}>
            Send report
          </RunButton>
        </form>
      )}
      {!isReady && <Problem text={error} />}
    </div>
  );
}
