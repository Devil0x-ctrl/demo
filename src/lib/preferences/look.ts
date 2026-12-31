export const LOOK_OPTIONS = [
  { value: "classic", label: "Classic", description: "Everything on one page, with a menu down the side" },
  { value: "studio", label: "Studio", description: "Your day on one screen: charts, week plan and who is in" },
  { value: "focus", label: "Focus", description: "One thing at a time, with a menu along the top" },
] as const;

export const LOOK_VALUES = LOOK_OPTIONS.map((option) => option.value);
export type Look = (typeof LOOK_VALUES)[number];
