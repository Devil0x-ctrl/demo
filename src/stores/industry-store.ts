import { create } from "zustand";

interface IndustryState {
  /** Undefined until the workspace has loaded in this browser. */
  industry: string | null | undefined;
}

export const useIndustryStore = create<IndustryState>()(() => ({ industry: undefined }));

export const setIndustry = (industry: string | null) => useIndustryStore.setState({ industry });
