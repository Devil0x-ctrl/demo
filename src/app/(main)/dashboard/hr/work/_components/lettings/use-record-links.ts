"use client";

import { useCallback, useEffect, useState } from "react";

import { toast } from "@/components/ui/toast";
import { demoToken, readDemoPortal, writeDemoPortal } from "@/lib/hr/lettings/demo-portal";
import type { PortalKind, PortalPhoto, RecordNote } from "@/lib/hr/lettings/portal";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../../../_components/hr-provider";

/** Missing tables and functions mean the database has not had this update yet. */
const NOT_THERE = new Set(["PGRST205", "PGRST202", "42P01"]);

const fail = (title: string, description = "Check your connection and try again.") =>
  toast.add({ type: "error", title, description });

/** Messages and photos on one record. They are read when the record is opened, not with everything else. */
export function useRecordNotes(recordId: string) {
  const { workspace } = useHr();
  const isLive = workspace.mode === "live";
  const [notes, setNotes] = useState<RecordNote[]>([]);
  const [photos, setPhotos] = useState<PortalPhoto[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");

  const load = useCallback(async () => {
    if (!isLive) {
      const saved = readDemoPortal();
      setNotes(
        saved.notes
          .filter((note) => note.record_id === recordId)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      );
      setPhotos(saved.photos.filter((photo) => photo.record_id === recordId));
      setState("ready");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const [messages, images] = await Promise.all([
      supabase.from("record_notes").select("*").eq("record_id", recordId).order("created_at").limit(500),
      supabase.from("portal_photos").select("id, record_id, image").eq("record_id", recordId).order("created_at"),
    ]);
    const error = messages.error ?? images.error;
    if (error) {
      setState(NOT_THERE.has(error.code) ? "missing" : "error");
      return;
    }
    setNotes(messages.data as RecordNote[]);
    setPhotos(images.data as PortalPhoto[]);
    setState("ready");
  }, [isLive, recordId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addNote = async (body: string, shared: PortalKind[]): Promise<boolean> => {
    const note = {
      record_id: recordId,
      author_kind: "staff" as const,
      author_name: workspace.user.name,
      body,
      shared_with: shared,
    };
    if (isLive) {
      const { error } = await createSupabaseBrowserClient()
        .from("record_notes")
        .insert({ ...note, organisation_id: workspace.organisation.id });
      if (error) {
        fail("Message not saved");
        return false;
      }
    } else {
      const saved = readDemoPortal();
      writeDemoPortal({
        ...saved,
        notes: [...saved.notes, { ...note, id: crypto.randomUUID(), created_at: new Date().toISOString() }],
      });
    }
    await load();
    return true;
  };

  return { notes, photos, state, addNote };
}

/** Makes, or finds again, the private link for one person or job. */
export function usePrivateLink() {
  const { workspace } = useHr();
  return async (kind: PortalKind, id: string): Promise<string | null> => {
    if (workspace.mode !== "live") return `${window.location.origin}/home/${demoToken(kind, id)}`;
    const { data, error } = await createSupabaseBrowserClient().rpc("create_portal_link", {
      target_org: workspace.organisation.id,
      link_kind: kind,
      target: id,
    });
    if (error || !data) {
      fail(
        "No link made",
        error && NOT_THERE.has(error.code)
          ? "Private pages are not available yet. We are still setting them up."
          : undefined,
      );
      return null;
    }
    return `${window.location.origin}/home/${(data as { token: string }).token}`;
  };
}

export function useSwitchOffLink() {
  const { workspace } = useHr();
  return async (id: string): Promise<boolean> => {
    if (workspace.mode !== "live") return true;
    const { error } = await createSupabaseBrowserClient()
      .from("portal_links")
      .delete()
      .or(`record_id.eq.${id},customer_id.eq.${id}`);
    if (error) fail("Link not switched off");
    return !error;
  };
}
