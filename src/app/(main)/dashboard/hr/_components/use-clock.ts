"use client";

import { todayKey } from "@/lib/hr/format";

import { useHr } from "./hr-provider";

/** The signed-in person's own time clock. */
export function useClock() {
  const { data, ownEmployeeId, insert, update } = useHr();
  const openClock = data.timesheets.find((row) => row.employee_id === ownEmployeeId && row.clock_in && !row.clock_out);

  return {
    openClock,
    clockIn: async () => {
      if (!ownEmployeeId || openClock) return;
      await insert(
        "timesheets",
        [
          {
            employee_id: ownEmployeeId,
            work_date: todayKey(),
            clock_in: new Date().toISOString(),
            clock_out: null,
            break_minutes: 0,
            task: null,
            status: "draft",
            review_note: null,
          },
        ],
        "Clocked in",
      );
    },
    clockOut: async () => {
      if (!openClock) return;
      await update(
        "timesheets",
        openClock.id,
        { clock_out: new Date().toISOString(), status: "submitted" },
        "Clocked out",
      );
    },
  };
}
