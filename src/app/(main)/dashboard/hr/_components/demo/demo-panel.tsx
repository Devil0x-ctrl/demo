"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";
import { ArrowRight, ChevronDown, CircleCheck, CircleDashed, FlaskConical, Lock, MessageCircle } from "lucide-react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { type DemoRole, demoLink, findPersona, isDemoRole, PERSONAS } from "@/lib/demo/people";
import {
  type DemoJob,
  type DemoTask,
  HR_ROOT,
  JOBS,
  jobsSeen,
  LOCKED_EXAMPLES,
  nextStep,
  type TourState,
  tasksFor,
  visitKey,
} from "@/lib/demo/tour";
import { INDUSTRIES } from "@/lib/hr/industries";
import { useLook } from "@/stores/preferences/look-provider";

import { useAskStore } from "../ask-store";
import { useHr } from "../hr-provider";

function Tick({ isDone }: Readonly<{ isDone: boolean }>) {
  return isDone ? (
    <CircleCheck className="mt-0.5 size-4 shrink-0" aria-label="Done" />
  ) : (
    <CircleDashed className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-label="Not done yet" />
  );
}

function Task({
  task,
  isDone,
  onAsk,
}: Readonly<{ task: DemoTask; isDone: boolean; onAsk: (question: string) => void }>) {
  const { ask } = task;
  const title = "text-left font-medium underline-offset-4 hover:underline";
  return (
    <li className="flex gap-2">
      <Tick isDone={isDone} />
      <div className="flex min-w-0 flex-col items-start">
        {ask ? (
          <button type="button" className={title} onClick={() => onAsk(ask)}>
            {task.title}
          </button>
        ) : (
          <Link className={title} href={task.href}>
            {task.title}
          </Link>
        )}
        <span className="text-muted-foreground">{task.hint}</span>
      </div>
    </li>
  );
}

function Job({ job, role, state }: Readonly<{ job: DemoJob; role: DemoRole; state: TourState }>) {
  const next = nextStep(job, state);
  const finished = job.steps.filter((step) => step.isDone(state)).length;
  return (
    <AccordionItem value={job.id}>
      <AccordionTrigger>
        <span className="flex flex-wrap items-center gap-2">
          {job.title}
          <Badge variant={next ? "outline" : "secondary"}>
            {next ? `${finished} of ${job.steps.length} steps` : "Finished"}
          </Badge>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-3 [&_a]:no-underline">
        <ol className="flex flex-col gap-2">
          {job.steps.map((step, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the steps of a job never change
            <li key={index} className="flex gap-2">
              <Tick isDone={step.isDone(state)} />
              <span>
                <span className="font-medium">{findPersona(step.role).label}:</span> {step.text}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground flex gap-2 text-xs">
          <Lock className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          {job.hidden}
        </p>
        {next &&
          (next.role === role ? (
            <Link className={cn(buttonVariants({ size: "sm" }), "w-fit")} href={next.href}>
              Do this step
              <ArrowRight data-icon="inline-end" />
            </Link>
          ) : (
            <a
              className={cn(buttonVariants({ size: "sm", variant: "outline" }), "w-fit")}
              href={demoLink(next.role, next.href)}
            >
              Continue as {findPersona(next.role).name}
              <ArrowRight data-icon="inline-end" />
            </a>
          ))}
      </AccordionContent>
    </AccordionItem>
  );
}

/** Says who the visitor is being, and gives them things to do. The full list is on the home page only. */
export function DemoPanel() {
  const { workspace, demo, updateOrganisation, resetSampleData } = useHr();
  const pathname = usePathname();
  const openChat = useAskStore((store) => store.ask);
  const [isSwitching, setIsSwitching] = useState(false);
  // Focus keeps the page itself at the top, so the list waits behind a button there.
  const isFocus = useLook() === "focus";
  const [isListOpen, setIsListOpen] = useState(false);
  const role = isDemoRole(workspace.role) ? workspace.role : "owner";
  const persona = findPersona(role);
  const { industry } = workspace.organisation;

  // A shared link can choose the kind of company. It is saved, then taken out of the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const business = url.searchParams.get("business");
    if (!business) return;
    url.searchParams.delete("business");
    window.history.replaceState(null, "", url);
    if (INDUSTRIES.some(({ value }) => value === business)) void updateOrganisation({ industry: business });
  }, [updateOrganisation]);

  // Opening a page ticks off the tasks and jobs that only ask people to look.
  useEffect(() => {
    if (!demo) return;
    const seen = [visitKey(role, pathname), ...jobsSeen(role, pathname, demo.progress)];
    const added = seen.filter((key) => !demo.progress.visited.includes(key));
    if (added.length > 0) demo.note(added);
  }, [demo, role, pathname]);

  if (!demo) return null;
  const state = demo.progress;
  const tasks = tasksFor(role, industry);
  const done = tasks.filter((task) => task.isDone(state)).length;
  const nextTask = tasks.find((task) => !task.isDone(state));
  // A job this person has just moved on is worth following to the next one.
  const waiting = JOBS.map((job) => ({ job, next: nextStep(job, state) })).find(
    ({ job, next }) => next && next.role !== role && job.steps[job.steps.indexOf(next) - 1]?.role === role,
  )?.next;
  const isHome = pathname === HR_ROOT;
  const showList = isHome && (!isFocus || isListOpen);
  const showChoices = !isFocus || isHome || isListOpen;
  // IT takes no part in these jobs, which is worth seeing too.
  const jobs = JOBS.filter((job) => role === "it" || job.steps.some((step) => step.role === role));
  const openJob = jobs.find((job) => nextStep(job, state)?.role === role) ?? jobs.find((job) => nextStep(job, state));
  const locked = LOCKED_EXAMPLES[role];
  const onAsk = (question: string) => {
    demo.note([visitKey(role, "ask")]);
    openChat(question);
  };

  return (
    <Card size="sm" data-panel="demo">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="size-4" aria-hidden="true" />
          Live demo: you are {persona.name}, {persona.label}
        </CardTitle>
        <CardDescription>
          {isHome ? `${persona.summary} Everything is made up, so click and change anything.` : persona.summary}
        </CardDescription>
        <CardAction>
          <Badge variant="outline">
            {done} of {tasks.length} tried
          </Badge>
        </CardAction>
      </CardHeader>
      {showChoices && (
        <CardContent className="flex flex-col gap-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect
              size="sm"
              aria-label="See the demo as"
              disabled={isSwitching}
              value={role}
              onChange={(event) => {
                setIsSwitching(true);
                window.location.assign(demoLink(event.target.value as DemoRole));
              }}
            >
              {PERSONAS.map(({ role: value, label, name }) => (
                <NativeSelectOption key={value} value={value}>
                  {label}: {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <NativeSelect
              size="sm"
              aria-label="Kind of company"
              value={industry ?? ""}
              onChange={(event) => void updateOrganisation({ industry: event.target.value })}
            >
              {INDUSTRIES.map(({ value, label }) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button size="sm" variant="ghost" onClick={() => void resetSampleData()}>
              Start again
            </Button>
            <a className={buttonVariants({ size: "sm", variant: "ghost" })} href="/demo/exit">
              Leave demo
            </a>
            {isFocus && isHome && (
              <Button
                size="sm"
                variant="outline"
                className="sm:ml-auto"
                aria-expanded={isListOpen}
                onClick={() => setIsListOpen(!isListOpen)}
              >
                {isListOpen ? "Hide the list" : "Things to try"}
                <ChevronDown
                  className={cn("transition-transform", isListOpen && "rotate-180")}
                  data-icon="inline-end"
                />
              </Button>
            )}
          </div>
          {showList && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section aria-label="Things to try" className="flex flex-col gap-3">
                <h2 className="font-medium">Things to try as {persona.name.split(" ")[0]}</h2>
                <ul className="flex flex-col gap-3">
                  {tasks.map((task) => (
                    <Task key={task.title} task={task} isDone={task.isDone(state)} onAsk={onAsk} />
                  ))}
                </ul>
                {locked.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-muted-foreground">Try to open a locked page:</span>
                    {locked.map(({ title, href }) => (
                      <Link key={href} className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href={href}>
                        <Lock data-icon="inline-start" />
                        {title}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
              <section aria-label="Jobs that move between people" className="flex flex-col gap-1">
                <h2 className="font-medium">Follow one job from person to person</h2>
                <p className="text-muted-foreground">
                  Do your step, then switch to the next person and find it waiting there.
                </p>
                <Accordion key={openJob?.id} defaultValue={openJob ? [openJob.id] : []}>
                  {jobs.map((job) => (
                    <Job key={job.id} job={job} role={role} state={state} />
                  ))}
                </Accordion>
              </section>
            </div>
          )}
        </CardContent>
      )}
      {!isHome && (isFocus || waiting || nextTask) && (
        <CardFooter className="flex-wrap gap-2">
          {waiting && (
            <a className={buttonVariants({ size: "sm" })} href={demoLink(waiting.role, waiting.href)}>
              Continue as {findPersona(waiting.role).name}: {waiting.text}
              <ArrowRight data-icon="inline-end" />
            </a>
          )}
          {nextTask &&
            (nextTask.ask ? (
              <Button size="sm" variant="outline" onClick={() => onAsk(nextTask.ask ?? "")}>
                <MessageCircle data-icon="inline-start" />
                Next: ask about pay
              </Button>
            ) : (
              <Link className={buttonVariants({ size: "sm", variant: "outline" })} href={nextTask.href}>
                Next: {nextTask.title}
              </Link>
            ))}
          {isFocus && (
            <Button size="sm" variant="ghost" aria-expanded={isListOpen} onClick={() => setIsListOpen(!isListOpen)}>
              {isListOpen ? "Done" : "Change person or company"}
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
