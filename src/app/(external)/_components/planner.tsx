"use client";

import { useId, useState, useSyncExternalStore } from "react";

import { CalendarPlus } from "lucide-react";

import { addDays, daysBetween, formatDate, todayKey, weekdayOf } from "@/lib/hr/format";
import { buildCalendar } from "@/lib/hr/ics";
import { addMonths, type ServiceDates, serviceDates } from "@/lib/hr/six-months";

import styles from "./landing.module.css";

const LONG = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const SHORT = { day: "numeric", month: "long" } as const;
const EARLIEST = "1960-01-01";
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

const noSubscription = () => () => undefined;

type Kind = "before" | "working" | "decide" | "right";

function kindOf(day: string, start: string, dates: ServiceDates): Kind {
  if (day < start) return "before";
  if (day >= dates.rightFrom) return "right";
  return day >= dates.decideBy ? "decide" : "working";
}

/** One row for each month, like the year planner on an office wall. */
function Wall({ start, dates, today }: Readonly<{ start: string; dates: ServiceDates; today: string }>) {
  const first = `${start.slice(0, 7)}-01`;
  const months = Array.from({ length: 7 }, (_, index) => addMonths(first, index));
  return (
    <div className={styles.wall} aria-hidden="true">
      {months.map((month) => (
        <div key={month} className={styles.month}>
          <span className={styles.monthName}>{formatDate(month, { month: "short" })}</span>
          {DAYS.map((number) => {
            const day = addDays(month, number - 1);
            if (day.slice(0, 7) !== month.slice(0, 7)) return <span key={number} />;
            const isWeekend = [0, 6].includes(weekdayOf(day));
            return (
              <span
                key={number}
                className={styles.day}
                data-kind={kindOf(day, start, dates)}
                data-weekend={isWeekend || undefined}
                data-today={day === today || undefined}
                data-mark={day === start || day === dates.decideBy || day === dates.rightFrom || undefined}
              >
                {(day === start || day === dates.decideBy || day === dates.rightFrom) && number}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function summary(start: string, dates: ServiceDates, today: string): string {
  if (start > today) return "They have not started yet, so put these dates in the diary now.";
  if (dates.rightFrom <= today) return "They already have the right. Follow a full, fair process before any dismissal.";
  const left = daysBetween(today, dates.decideBy);
  if (left < 0) return "There is less than a week left. Get advice before you decide anything.";
  if (left === 0) return "Today is the last day to decide and still leave the legal week's notice.";
  return `You have ${left} ${left === 1 ? "day" : "days"} to finish a fair review.`;
}

function saveToCalendar(dates: ServiceDates) {
  const event = (id: string, title: string, date: string) => ({
    id: `${id}-${date}`,
    title,
    starts: date,
    ends: date,
    all_day: true,
  });
  const file = buildCalendar("Six-month dates", [
    event("check-in", "Three-month check-in with new starter", dates.checkIn),
    event("decide", "Last day to finish probation review", dates.decideBy),
    event("right", "New starter can now claim unfair dismissal", dates.rightFrom),
  ]);
  const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "six-month-dates.ics";
  link.click();
  URL.revokeObjectURL(url);
}

/** Works out the dates in the visitor's own browser. Nothing typed here is sent anywhere. */
export function Planner() {
  const id = useId();
  // The page is built ahead of time, so today's date is only known once it is open.
  const today = useSyncExternalStore(noSubscription, todayKey, () => null);
  const [typed, setTyped] = useState<string | null>(null);

  const example = today ? addMonths(today, -3) : "";
  const value = typed ?? example;
  const isValid = /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= EARLIEST && value <= addDays(today ?? value, 730);
  // While someone is typing, the last complete date stays on the wall.
  const [lastGood, setLastGood] = useState<string | null>(null);
  const start = isValid ? value : (lastGood ?? example);
  const dates = start ? serviceDates(start) : null;

  return (
    <section className={styles.planner} aria-labelledby={`${id}-title`}>
      <div className={styles.ask}>
        <h2 id={`${id}-title`}>When does the new six-month rule reach your new starter?</h2>
        <div className={styles.field}>
          <label htmlFor={`${id}-start`}>Their first day at work</label>
          <input
            id={`${id}-start`}
            type="date"
            min={EARLIEST}
            value={value}
            aria-describedby={`${id}-help`}
            onChange={(event) => {
              if (isValid) setLastGood(value);
              setTyped(event.target.value);
            }}
          />
          <p id={`${id}-help`}>
            {typed !== null && !isValid
              ? "Enter a full date, up to two years from now."
              : "Free, no sign-up. It stays in your browser."}
          </p>
        </div>
      </div>
      {start && dates && today ? (
        <>
          <Wall start={start} dates={dates} today={today} />
          <dl className={styles.dates}>
            <div data-kind="working">
              <dt>Check in by</dt>
              <dd>{formatDate(dates.checkIn, SHORT)}</dd>
            </div>
            <div data-kind="decide">
              <dt>Decide by</dt>
              <dd>{formatDate(dates.decideBy, SHORT)}</dd>
            </div>
            <div data-kind="right">
              <dt>Can claim unfair dismissal from</dt>
              <dd>{formatDate(dates.rightFrom, LONG)}</dd>
            </div>
          </dl>
          <div className={styles.verdict}>
            <p aria-live="polite">{summary(start, dates, today)}</p>
            {dates.rightFrom > today && (
              <button type="button" onClick={() => saveToCalendar(dates)}>
                <CalendarPlus aria-hidden="true" />
                Add to my calendar
              </button>
            )}
          </div>
        </>
      ) : (
        <div className={styles.waiting} />
      )}
      <p className={styles.small}>
        For employees in England, Scotland and Wales. Some dismissals are unfair from day one, whatever the date. A
        guide, not legal advice: check with{" "}
        <a href="https://www.acas.org.uk/dismissals/law-changes" target="_blank" rel="noreferrer">
          Acas
        </a>
        .
      </p>
    </section>
  );
}
