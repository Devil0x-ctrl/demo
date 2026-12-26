"use client";

import { type ChangeEvent, useRef, useState } from "react";

import { Download, FileUp, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { daysBetween, formatDate, todayKey } from "@/lib/hr/format";
import type { EmployeeDocument } from "@/lib/hr/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../../_components/hr-provider";
import {
  EmptyState,
  PageHeader,
  RecordTable,
  RowActions,
  StatGrid,
  StatusBadge,
  TwoLine,
} from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const BUCKET = "employee-documents";
const MAX_BYTES = 10 * 1024 * 1024;
const CATEGORIES = ["Contract", "Compliance", "Policy", "Performance", "Training", "Other"];

function UploadButton({ document }: Readonly<{ document: EmployeeDocument }>) {
  const { workspace, update } = useHr();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.add({ type: "error", title: "File too large", description: "Files can be up to 10 MB." });
      return;
    }
    setBusy(true);
    const extension = /\.[a-z0-9]{1,8}$/i.exec(file.name)?.[0].toLowerCase() ?? "";
    const path = `${workspace.organisation.id}/${document.employee_id}/${crypto.randomUUID()}${extension}`;
    const storage = createSupabaseBrowserClient().storage.from(BUCKET);
    const { error } = await storage.upload(path, file);
    if (error) toast.add({ type: "error", title: "Upload failed", description: error.message });
    else if (!(await update("employee_documents", document.id, { storage_path: path }, "File uploaded"))) {
      await storage.remove([path]);
    }
    setBusy(false);
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        className="hidden"
        tabIndex={-1}
        aria-label={`File for ${document.title}`}
        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
        onChange={(event) => void upload(event)}
      />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner data-icon="inline-start" /> : <FileUp data-icon="inline-start" />}
        Upload file
      </Button>
    </>
  );
}

export function DocumentsView() {
  const { workspace, data, can, insert, remove } = useHr();
  const { options, nameOf } = usePeople();
  const today = todayKey();

  if (!can.manageHr) {
    return <EmptyState title="Documents are private" description="Only HR can see employee documents." />;
  }

  const daysLeft = (row: EmployeeDocument) => (row.expires_on ? daysBetween(today, row.expires_on) : null);
  const expiring = data.employee_documents.filter((row) => {
    const days = daysLeft(row);
    return days !== null && days >= 0 && days <= 60;
  });

  const open = async (row: EmployeeDocument) => {
    const { data: signed, error } = await createSupabaseBrowserClient()
      .storage.from(BUCKET)
      .createSignedUrl(row.storage_path, 60, { download: true });
    if (error) toast.add({ type: "error", title: "File could not be opened", description: error.message });
    else window.location.assign(signed.signedUrl);
  };

  const deleteDocument = async (row: EmployeeDocument) => {
    if (row.storage_path) {
      const { error } = await createSupabaseBrowserClient().storage.from(BUCKET).remove([row.storage_path]);
      if (error) {
        toast.add({ type: "error", title: "File could not be deleted", description: error.message });
        return;
      }
    }
    await remove("employee_documents", row.id, "Document deleted");
  };

  return (
    <>
      <PageHeader
        section="People & compliance / Records"
        title="Documents & contracts"
        description="Keep contracts, licences and certificates together, and see what is about to expire."
      >
        <RecordDialog
          label="Add document"
          title="Add document"
          description={
            workspace.mode === "live"
              ? "Save the details first, then upload the file from the list."
              : "File upload starts working once a database is connected."
          }
          fields={[
            { name: "employee_id", label: "Employee", type: "select", required: true, options },
            {
              name: "category",
              label: "Category",
              type: "select",
              required: true,
              options: CATEGORIES.map((name) => ({ value: name, label: name })),
            },
            { name: "title", label: "Document name", required: true },
            { name: "expires_on", label: "Expiry date", type: "date" },
          ]}
          initial={{ category: "Contract" }}
          onSubmit={async (values) =>
            Boolean(
              await insert(
                "employee_documents",
                [
                  {
                    employee_id: values.employee_id,
                    title: values.title,
                    category: values.category,
                    storage_path: "",
                    expires_on: values.expires_on || null,
                    created_at: new Date().toISOString(),
                  },
                ],
                "Document added",
              ),
            )
          }
        />
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Documents", value: data.employee_documents.length },
          { label: "Expiring within 60 days", value: expiring.length },
          { label: "Expired", value: data.employee_documents.filter((row) => (daysLeft(row) ?? 0) < 0).length },
          { label: "File missing", value: data.employee_documents.filter((row) => !row.storage_path).length },
        ]}
      />
      <RecordTable
        title="Document register"
        rows={data.employee_documents}
        emptyTitle="No documents yet"
        emptyDescription="Add a contract or certificate to start the register."
        searchText={(row) => `${row.title} ${row.category} ${nameOf(row.employee_id)}`}
        columns={[
          { header: "Document", cell: (row) => <TwoLine primary={row.title} secondary={row.category} /> },
          { header: "Employee", cell: (row) => nameOf(row.employee_id) },
          { header: "Added", cell: (row) => formatDate(row.created_at) },
          {
            header: "Expiry",
            cell: (row) => {
              const days = daysLeft(row);
              if (days === null) return "—";
              if (days < 0) return <StatusBadge status="expired" label={`Expired ${formatDate(row.expires_on)}`} />;
              return days <= 60 ? (
                <StatusBadge status="expiring" label={`${days} days left`} />
              ) : (
                formatDate(row.expires_on)
              );
            },
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                {workspace.mode === "live" && !row.storage_path && <UploadButton document={row} />}
                {row.storage_path && (
                  <Button size="sm" variant="outline" onClick={() => void open(row)}>
                    <Download data-icon="inline-start" />
                    Download
                  </Button>
                )}
                <ConfirmButton
                  label={
                    <>
                      <Trash2 />
                      <span className="sr-only">Delete {row.title}</span>
                    </>
                  }
                  title={`Delete ${row.title}?`}
                  description="The record and its file are permanently deleted."
                  confirmLabel="Delete"
                  onConfirm={() => deleteDocument(row)}
                />
              </RowActions>
            ),
          },
        ]}
      />
    </>
  );
}
