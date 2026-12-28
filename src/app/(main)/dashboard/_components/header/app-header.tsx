"use client";

import type { ReactNode } from "react";

import { useLook } from "@/stores/preferences/look-provider";

/** Draws the header that belongs to the chosen look. */
export function AppHeader({ focus, classic }: Readonly<{ focus: ReactNode; classic: ReactNode }>) {
  return useLook() === "focus" ? focus : classic;
}
