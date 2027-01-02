import { create } from "zustand";

interface HelperState {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
}

/** Lets the "How does this page work?" button bring the helper back. */
export const useHelperStore = create<HelperState>()((set) => ({
  isOpen: false,
  setOpen: (isOpen) => set({ isOpen }),
}));

const KEY = "hr-demo-helper-v1";

interface Memory {
  /** Pages it has already explained by itself. */
  seen: string[];
  isOff: boolean;
}

export function readMemory(): Memory {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Memory>;
    return { seen: Array.isArray(saved.seen) ? saved.seen : [], isOff: saved.isOff === true };
  } catch {
    return { seen: [], isOff: false };
  }
}

export function saveMemory(memory: Memory) {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // Browsers can block storage. The helper then introduces itself again next time.
  }
}
