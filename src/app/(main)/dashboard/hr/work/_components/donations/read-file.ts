import { type Cell, parseCsv } from "@/lib/hr/donations/read";

const MAX_BYTES = 10_000_000;
export const MAX_ROWS = 20_000;

/** Older spreadsheets save £ signs and accents in the Windows alphabet. */
function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Reads the file inside the browser. The file itself is never uploaded. */
export async function readSpreadsheet(file: File, what = "donations"): Promise<Cell[][]> {
  if (file.size > MAX_BYTES) throw new Error("This file is over 10 MB. Save a smaller one and try again.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls")) throw new Error("This is an old Excel file. Save it as .xlsx or .csv and try again.");
  let rows: Cell[][];
  if (name.endsWith(".xlsx")) {
    try {
      const { default: readExcel } = await import("read-excel-file/universal-single-thread");
      const sheets = await readExcel(file);
      // Reports sometimes have a cover sheet, so the fullest one is used.
      rows = sheets.reduce<Cell[][]>((most, { data }) => (data.length > most.length ? data : most), []);
    } catch {
      throw new Error("This Excel file could not be opened. Save it as .csv and try again.");
    }
  } else rows = parseCsv(decode(await file.arrayBuffer()));
  if (rows.length < 2) throw new Error(`There are no ${what} in this file.`);
  if (rows.length > MAX_ROWS) throw new Error("This file has over 20,000 rows. Save a shorter one and try again.");
  return rows;
}

/** Made up, so people can see how a file is read before using their own. */
export const SAMPLE_FILE = `Donation Ref,Donation Date,Donor First Name,Donor Last Name,Donor Email,Donor Address Line 1,Donor Postcode,Donation Amount,Fee,Gift Aid,Campaign
S-1001,03/12/2026,Amelia,Hart,amelia@example.com,14 Mill Lane,LS6 2AB,50.00,1.25,Yes,Winter meals
S-1002,04/12/2026,Joseph,Okafor,joseph@example.com,Flat 2 Albion Court,M1 4BT,25.00,0.78,Yes,Winter meals
S-1003,06/12/2026,Priya,Shah,priya@example.com,,,120.00,2.58,Yes,Youth club
S-1004,07/12/2026,,,,,,10.00,0.49,No,Winter meals
S-1005,09/12/2026,Tom,Ellery,tom@example.com,3 Quarry Road,S10 1AA,"1,000.00",19.30,No,Youth club
S-1006,not known,Lena,Frost,lena@example.com,8 Park View,YO1 7AA,15.00,0.59,Yes,Youth club
`;
