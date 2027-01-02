import { z } from "zod";

export const CONTACT_TOPICS = {
  question: "A question",
  problem: "Something is not working",
  billing: "Price, payment or an invoice",
  privacy: "My personal information",
  security: "A security problem",
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPICS;
export const isContactTopic = (value: unknown): value is ContactTopic =>
  typeof value === "string" && Object.hasOwn(CONTACT_TOPICS, value);

export const contactSchema = z.object({
  topic: z.enum(Object.keys(CONTACT_TOPICS) as [ContactTopic, ...ContactTopic[]]),
  name: z.string().trim().min(1, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a full email address.")),
  company: z.string().trim().max(160).default(""),
  message: z.string().trim().min(10, "Tell us a little more.").max(4000, "Keep your message under 4,000 letters."),
  /** Never shown to people. */
  website: z.string().max(200).default(""),
});
