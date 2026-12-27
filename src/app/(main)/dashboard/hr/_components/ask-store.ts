import { create } from "zustand";

interface AskState {
  isOpen: boolean;
  /** A new object each time, so the same question can be asked twice. */
  question: { text: string } | null;
  setOpen: (isOpen: boolean) => void;
  ask: (text: string) => void;
}

/** Lets any page open the chat with a question already asked. */
export const useAskStore = create<AskState>()((set) => ({
  isOpen: false,
  question: null,
  setOpen: (isOpen) => set({ isOpen }),
  ask: (text) => set({ isOpen: true, question: { text } }),
}));
