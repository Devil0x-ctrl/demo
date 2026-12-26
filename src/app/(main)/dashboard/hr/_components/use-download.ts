import { toast } from "@/components/ui/toast";
import { canDownloadFiles } from "@/lib/hr/downloads";
import { downloadCsv } from "@/lib/hr/format";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "./hr-provider";

type Rows = Parameters<typeof downloadCsv>[1];

/** Every spreadsheet leaves the app through here, so the company's rule and the download log always apply. */
export function useDownload() {
  const { workspace, data, can } = useHr();
  const canDownload = canDownloadFiles(data, can);

  const download = async (fileName: string, rows: Rows): Promise<boolean> => {
    if (!canDownload) return false;
    if (workspace.mode === "live") {
      const { error } = await createSupabaseBrowserClient().rpc("log_download", {
        target_org: workspace.organisation.id,
        file_name: fileName,
        row_count: Math.max(0, rows.length - 1),
      });
      // No record, no file. Otherwise a download could slip past the log.
      if (error) {
        toast.add({ type: "error", title: "File not downloaded", description: "Check your connection and try again." });
        return false;
      }
    }
    downloadCsv(fileName, rows);
    return true;
  };
  return { canDownload, download };
}
