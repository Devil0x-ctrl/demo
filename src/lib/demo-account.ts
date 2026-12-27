/**
 * The public demo. These details are meant to be shared: they only open made-up data that lives in the visitor's own
 * browser. They are not a real account, so there is no password to change and nothing for one visitor to spoil.
 */
export const DEMO_EMAIL = "demo@ninjabyte.co";
export const DEMO_PASSWORD = "NinjaDemo2026!";
export const DEMO_COOKIE = "hr_demo";

/** Ends any demo on the way to a real account. */
export const leaveDemoTo = (path: string) => `/demo/exit?next=${encodeURIComponent(path)}`;
