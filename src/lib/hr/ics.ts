import { addDays } from "./format";

export interface CalendarEvent {
  id: string;
  title: string;
  starts: string;
  ends: string;
  all_day: boolean;
}

const escapeText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");

const encoder = new TextEncoder();
const byteLength = (text: string) => encoder.encode(text).length;

/** Calendar files allow 75 bytes on a line. Longer ones carry on after a space. */
function fold(line: string): string {
  const pieces: string[] = [];
  let piece = "";
  for (const character of line) {
    if (byteLength(piece + character) > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(piece);
      piece = "";
    }
    piece += character;
  }
  return [...pieces, piece].join("\r\n ");
}

const day = (value: string) => value.slice(0, 10).replaceAll("-", "");
const moment = (value: string) => `${new Date(value).toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;

/** Builds a calendar that Google, Outlook and Apple can all subscribe to. */
export function buildCalendar(name: string, events: CalendarEvent[], now = new Date()): string {
  const stamp = moment(now.toISOString());
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HR SaaS UK//Calendar//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-PUBLISHED-TTL:PT1H",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${event.id}@hr-saas-uk`,
      `DTSTAMP:${stamp}`,
      // An all-day event ends on the day after its last day.
      ...(event.all_day
        ? [`DTSTART;VALUE=DATE:${day(event.starts)}`, `DTEND;VALUE=DATE:${day(addDays(event.ends.slice(0, 10), 1))}`]
        : [`DTSTART:${moment(event.starts)}`, `DTEND:${moment(event.ends)}`]),
      `SUMMARY:${escapeText(event.title)}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
