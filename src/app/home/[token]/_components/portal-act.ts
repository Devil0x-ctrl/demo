import { createContext, use } from "react";

import type { PortalAction, PortalAnswer } from "@/lib/hr/lettings/portal";

/** Saves one press. Returns null when it worked, or what went wrong in words for the person. */
export type Act = (action: PortalAction, target: string | null, answer: PortalAnswer) => Promise<string | null>;

export const ActContext = createContext<Act>(async () => "This page is not ready yet.");
export const useAct = () => use(ActContext);
