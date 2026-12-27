import { toast } from "@/components/ui/toast";
import { canDownloadFiles } from "@/lib/hr/downloads";
import { downloadCsv } from "@/lib/hr/format";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "./hr-provider";

type Rows = Parameters<typeof downloadCsv>[1];
export interface ExcelSheet {
  name: string;
  /** Headings first. */
  rows: Rows;
}

const readableWidth = (rows: Rows, column: number) =>
  Math.min(45, Math.max(10, ...rows.slice(0, 200).map((row) => String(row[column] ?? "").length + 2)));

/** Text is always stored as text, so nothing in a cell can run as a formula. */
async function saveExcel(fileName: string, sheets: ExcelSheet[]) {
  const { default: writeExcel } = await import("write-excel-file/universal-single-thread");
  const file = await writeExcel(
    sheets.map(({ name, rows }) => ({
      sheet: name,
      stickyRowsCount: 1,
      columns: rows[0].map((_, column) => ({ width: readableWidth(rows, column) })),
      data: rows.map((row, index) =>
        row.map((value) => {
          if (value === null || value === "") return null;
          if (index === 0) return { value: String(value), type: String, fontWeight: "bold" as const };
          return typeof value === "number"
            ? { value, type: Number, format: Number.isInteger(value) ? "0" : "#,##0.00" }
            : { value, type: String };
        }),
      ),
    })),
  ).toBlob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Every spreadsheet leaves the app through here, so the company's rule and the download log always apply. */
export function useDownload() {
  const { workspace, data, can } = useHr();
  const canDownload = canDownloadFiles(data, can);

  const isAllowed = async (fileName: string, count: number): Promise<boolean> => {
    if (!canDownload) return false;
    if (workspace.mode === "live") {
      const { error } = await createSupabaseBrowserClient().rpc("log_download", {
        target_org: workspace.organisation.id,
        file_name: fileName,
        row_count: count,
      });
      // No record, no file. Otherwise a download could slip past the log.
      if (error) {
        toast.add({ type: "error", title: "File not downloaded", description: "Check your connection and try again." });
        return false;
      }
    }
    return true;
  };

  const download = async (fileName: string, rows: Rows): Promise<boolean> => {
    if (!(await isAllowed(fileName, Math.max(0, rows.length - 1)))) return false;
    downloadCsv(fileName, rows);
    return true;
  };

  const downloadExcel = async (fileName: string, sheets: ExcelSheet[]): Promise<boolean> => {
    if (!(await isAllowed(fileName, Math.max(0, sheets[0].rows.length - 1)))) return false;
    try {
      await saveExcel(fileName, sheets);
      return true;
    } catch {
      toast.add({ type: "error", title: "File not made", description: "Try again, or choose CSV instead." });
      return false;
    }
  };
  return { canDownload, download, downloadExcel };
}
