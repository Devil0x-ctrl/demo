"use client";

import { useLook } from "@/stores/preferences/look-provider";

import { FocusHome } from "./focus/focus-home";
import { Overview } from "./overview";
import { StudioHome } from "./studio/studio-home";

/** The home page of the chosen look. All work from the same records. */
export function Home() {
  const look = useLook();
  if (look === "focus") return <FocusHome />;
  return look === "studio" ? <StudioHome /> : <Overview />;
}
