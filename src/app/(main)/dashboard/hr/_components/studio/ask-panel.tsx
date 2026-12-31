"use client";

import { type FormEvent, useId, useState } from "react";

import { ArrowUp, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ROLE_SUGGESTIONS } from "@/lib/hr/ai/agents";

import { useAskStore } from "../ask-store";
import { useHr } from "../hr-provider";

const COMMON = ["What needs my attention today?", "Who is off in the next two weeks?", "Which bills are due?"];

/** The one place on the page with every colour, because it can be asked about anything. */
export function AskPanel() {
  const id = useId();
  const { workspace } = useHr();
  const ask = useAskStore((store) => store.ask);
  const [question, setQuestion] = useState("");
  const ideas = (ROLE_SUGGESTIONS[workspace.role] ?? COMMON).slice(0, 3);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!question.trim()) return;
    ask(question.trim());
    setQuestion("");
  };

  return (
    <section aria-labelledby={`${id}-title`} className="studio-ask">
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Sparkles className="size-4.5" aria-hidden="true" />
        Ask about your work
      </h2>
      <form onSubmit={submit}>
        <label className="sr-only" htmlFor={`${id}-question`}>
          Your question
        </label>
        <input
          id={`${id}-question`}
          value={question}
          maxLength={500}
          autoComplete="off"
          placeholder="Ask anything your login covers"
          onChange={(event) => setQuestion(event.target.value)}
        />
        <Button type="submit" size="icon" aria-label="Ask" disabled={!question.trim()}>
          <ArrowUp />
        </Button>
      </form>
      <ul className="flex flex-wrap gap-2">
        {ideas.map((idea) => (
          <li key={idea}>
            <button type="button" onClick={() => ask(idea)}>
              {idea}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
