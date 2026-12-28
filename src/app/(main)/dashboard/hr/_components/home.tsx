"use client";

import { useLook } from "@/stores/preferences/look-provider";

import { FocusHome } from "./focus/focus-home";
import { Overview } from "./overview";

/** The home page of the chosen look. Both work from the same records. */
export function Home() {
  return useLook() === "focus" ? <FocusHome /> : <Overview />;
}
