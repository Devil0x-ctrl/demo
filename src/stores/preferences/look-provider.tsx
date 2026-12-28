"use client";

import { createContext, type ReactNode, use } from "react";

import type { Look } from "@/lib/preferences/look";

import { usePreferencesStore } from "./preferences-provider";

const SavedLookContext = createContext<Look | null>(null);

/** Passes on the look the server read, so the first page drawn is already the right one. */
export function SavedLookProvider({ look, children }: Readonly<{ look: Look; children: ReactNode }>) {
  return <SavedLookContext value={look}>{children}</SavedLookContext>;
}

export function useLook(): Look {
  const saved = use(SavedLookContext);
  const current = usePreferencesStore((state) => state.values.app_look);
  const isSynced = usePreferencesStore((state) => state.isSynced);
  return isSynced || !saved ? current : saved;
}
