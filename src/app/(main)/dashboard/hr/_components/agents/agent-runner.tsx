"use client";

import { useEffect, useRef } from "react";

import { toast } from "@/components/ui/toast";
import { todayKey } from "@/lib/hr/format";

import { callApi } from "../call-api";
import { useHr } from "../hr-provider";
import { useAgents } from "./use-agents";

/** The most sent in one go, so a first run can never surprise everyone at once. */
const MOST = 10;

/**
 * Sends the reminders an owner chose to have sent by themselves. It runs once a day in each browser, when someone
 * who manages those records opens the app. The database checks every one again, and never lets two through.
 */
export function AgentRunner() {
  const { workspace, reload } = useHr();
  const { state, work, refresh } = useAgents();
  const started = useRef(false);
  const isLive = workspace.mode === "live";
  const key = `hr-agents-ran-${workspace.organisation.id}-${workspace.user.id}`;

  useEffect(() => {
    if (!isLive || state !== "ready" || started.current) return;
    // Only what was already allowed when the app opened. Changing a setting never sends anything there and then.
    started.current = true;
    const ready = work.flatMap(({ jobs }) => jobs.filter((job) => job.type === "email" && job.canRun)).slice(0, MOST);
    if (ready.length === 0) return;
    const today = todayKey();
    try {
      if (localStorage.getItem(key) === today) return;
      localStorage.setItem(key, today);
    } catch {
      // Without storage it runs each time the app opens. The database still stops anything being sent twice.
    }
    void (async () => {
      let sent = 0;
      for (const job of ready) {
        const result = await callApi("/api/hr/agents/send", "POST", { agent: job.agent, record: job.id });
        if (result.ok) sent += 1;
      }
      if (sent === 0) return;
      toast.add({
        type: "success",
        title: `Your agents sent ${sent} ${sent === 1 ? "reminder" : "reminders"}`,
        description: "See them on the AI agents page.",
      });
      refresh();
      await reload();
    })();
  }, [isLive, state, work, key, refresh, reload]);

  return null;
}
