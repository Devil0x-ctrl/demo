import { HR_TABLES, type HrData } from "./types";

type Value = string | number | null;

/** Excel holds 32,767 letters in a cell. */
const MOST_LETTERS = 32_000;
const LONGEST_SHEET_NAME = 31;
/** A saved picture is thousands of letters that mean nothing in a spreadsheet. */
const isPicture = (value: unknown) => typeof value === "string" && value.startsWith("data:");

function toCell(value: unknown): Value {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isPicture(value)) return "(picture)";
  return (typeof value === "string" ? value : JSON.stringify(value)).slice(0, MOST_LETTERS);
}

const heading = (column: string) => column.replaceAll("_", " ");

/** Every list this person can see, one sheet each, for the company to keep. */
export function fullCopy(data: HrData, company: string, today: string): { name: string; rows: Value[][] }[] {
  const sheets = HR_TABLES.flatMap((table) => {
    const rows = data[table] as unknown as Record<string, unknown>[];
    if (rows.length === 0) return [];
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((name) => name !== "organisation_id");
    return [
      {
        name: heading(table).slice(0, LONGEST_SHEET_NAME),
        rows: [columns.map(heading), ...rows.map((row) => columns.map((column) => toCell(row[column])))],
      },
    ];
  });
  return [
    {
      name: "About this file",
      rows: [
        ["List", "Rows"],
        ...sheets.map(({ name, rows }) => [name, rows.length - 1]),
        [`${company}, ${today}`, null],
      ],
    },
    ...sheets,
  ];
}
