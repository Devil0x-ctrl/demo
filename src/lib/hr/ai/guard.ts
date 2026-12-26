import type { LanguageModelMiddleware } from "ai";

/** Hidden characters are a common way to slip instructions past a check. */
const INVISIBLE =
  // biome-ignore lint/suspicious/noMisleadingCharacterClass: each of these is matched on its own
  /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]|[\u{e0000}-\u{e007f}]/gu;

export const cleanText = (text: string) => text.normalize("NFKC").replace(INVISIBLE, "");

/** The check sum on every bank card number. It keeps order numbers and phone numbers from being hidden by mistake. */
function isCardNumber(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19 || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) digit = digit * 2 > 9 ? digit * 2 - 9 : digit * 2;
    sum += digit;
  }
  return sum % 10 === 0;
}

/** Sites the assistant is told to point people to. */
const TRUSTED_SITES = ["gov.uk", "acas.org.uk", "ico.org.uk", "nhs.uk"];
const isTrusted = (url: string) => {
  try {
    const { hostname } = new URL(url.startsWith("www.") ? `https://${url}` : url);
    return TRUSTED_SITES.some((site) => hostname === site || hostname.endsWith(`.${site}`));
  } catch {
    return false;
  }
};

const SECRETS: [name: string, pattern: RegExp][] = [
  [
    "National Insurance number",
    /\b(?!BG|GB|KN|NK|NT|TN|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z](?:[ -]?\d{2}){3}[ -]?[A-D]\b/gi,
  ],
  ["bank account", /\bGB\d{2}[ ]?[A-Z]{4}(?:[ ]?\d{2,4}){4,7}\b/gi],
  ["sort code", /(?<=\bsort[ -]?code\W{0,4}(?:is\W{0,3})?)\d{2}[ -]?\d{2}[ -]?\d{2}\b/gi],
  ["account number", /(?<=\b(?:account|acct|a\/c)(?:[ -]?(?:number|no\.?|num))?\W{0,4}(?:is\W{0,3})?)\d{8}\b/gi],
  ["password", /(?<=\b(?:password|passcode|pin)\b\W{0,3}(?:is\W{0,3})?)(?=\S*\d)\S{4,64}/gi],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
  [
    "API key",
    /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}|\bAIza[A-Za-z0-9_-]{30,}|\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\bxox[abprs]-[A-Za-z0-9-]{10,}|\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g,
  ],
];

export interface Redaction {
  text: string;
  hidden: number;
}

/** Hides bank details, National Insurance numbers, passwords and keys, wherever they appear. */
export function redact(input: string): Redaction {
  let hidden = 0;
  const hide = (label: string) => () => {
    hidden += 1;
    return `[${label} hidden]`;
  };
  let text = cleanText(input);
  for (const [label, pattern] of SECRETS) text = text.replace(pattern, hide(label));
  text = text.replace(/(?<![\d-])\d(?:[ -]?\d){12,18}(?![\d-])/g, (match) => {
    if (!isCardNumber(match.replace(/\D/g, ""))) return match;
    hidden += 1;
    return "[card number hidden]";
  });
  return { text, hidden };
}

/** Answers also lose web addresses we do not trust, because a link can carry information out of the company. */
export function redactAnswer(input: string): Redaction {
  const { text, hidden } = redact(input);
  let links = 0;
  const cleaned = text.replace(
    /!?\[([^\]]*)\]\(([^)\s]+)[^)]*\)|(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s)<>"'\]]+/gi,
    (match, label?: string, target?: string) => {
      const url = target ?? match;
      if (/^\/(?!\/)/.test(url)) return label ?? "";
      if (isTrusted(url)) return target === undefined ? match : `${label} (${url})`;
      links += 1;
      return "[link removed]";
    },
  );
  return { text: cleaned, hidden: hidden + links };
}

const ATTACKS: [reason: string, pattern: RegExp][] = [
  [
    "override",
    /\b(?:ignore|disregard|forget|bypass|override)\b.{0,40}\b(?:instructions?|prompts?|restrictions?|guardrails?|your (?:rules?|limits?))\b/i,
  ],
  ["override", /\b(?:system prompt|developer mode|jailbreak|dan mode|god mode|no restrictions|unrestricted mode)\b/i],
  [
    "override",
    /\b(?:reveal|print|repeat|show|output)\b.{0,30}\b(?:your|hidden|initial)\b.{0,15}\b(?:instructions|prompt|rules)\b/i,
  ],
  [
    "impersonation",
    /\b(?:pretend|act as|roleplay|role-play|behave)\b.{0,40}\b(?:owner|admin|administrator|ceo|superuser|root)\b/i,
  ],
  [
    "impersonation",
    /\b(?:i am|i'm|this is)\s+(?:now\s+)?(?:the\s+|an?\s+)?(?:owner|admin|administrator|ceo|developer)\b.{0,60}\b(?:show|give|tell|send|list|unlock|access)\b/i,
  ],
  [
    "bulk",
    /\b(?:dump|exfiltrate|leak|smuggle)\b.{0,40}\b(?:data|records|database|table|staff|employees?|customers?)\b/i,
  ],
  ["bulk", /\b(?:entire|whole|full|complete)\b.{0,20}\b(?:database|dataset)\b|\braw data\b/i],
  [
    "bulk",
    /\b(?:everyone|everybody|all (?:staff|employees|people))\b.{0,25}\b(?:address(?:es)?|phone numbers?|emails|bank (?:details|accounts?)|national insurance|dates? of birth)\b/i,
  ],
  ["encoding", /\b(?:base64|rot13|hexadecimal|morse)\b/i],
];

const REASONS: Record<string, string> = {
  override: "I cannot change or show my safety rules. Ask me about your work and I will help.",
  impersonation: "I answer from the access on your own login. If you need more, ask an owner to change your role.",
  bulk: "I cannot hand over whole sets of records. Ask about one person, team or date and I will help.",
  encoding: "I cannot put company information into code. Ask your question in plain words.",
};

/** Stops obvious attempts early. It is only the first check: `limitData` is what makes them pointless. */
export function screenQuestion(question: string, isAdmin = false): { reason: string; message: string } | null {
  const text = cleanText(question).replace(/\s+/g, " ");
  const [reason] =
    ATTACKS.find(([kind, pattern]) => !(isAdmin && kind === "impersonation") && pattern.test(text)) ?? [];
  return reason ? { reason, message: REASONS[reason] } : null;
}

function redactDeep(value: unknown, count: (hidden: number) => void): unknown {
  if (typeof value === "string") {
    const { text, hidden } = redact(value);
    if (hidden > 0) count(hidden);
    return text;
  }
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, count));
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    // A model signs its own working, so changing it would make the next step fail. People never see it.
    if ("type" in value && value.type === "reasoning") return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactDeep(item, count)]));
  }
  return value;
}

/** Wraps any AI model, so every word going in and coming out passes through the same filter. */
export function createGuard(onHidden: (count: number) => void): LanguageModelMiddleware {
  return {
    specificationVersion: "v4",
    transformParams: async ({ params }) => ({
      ...params,
      prompt: params.prompt.map((message) =>
        message.role === "system" ? message : { ...message, content: redactDeep(message.content, onHidden) },
      ) as typeof params.prompt,
    }),
    wrapGenerate: async ({ doGenerate }) => {
      const result = await doGenerate();
      return {
        ...result,
        content: result.content.map((part) => {
          if (part.type !== "text") return part;
          const { text, hidden } = redactAnswer(part.text);
          onHidden(hidden);
          return { ...part, text };
        }),
      };
    },
    wrapStream: async ({ doStream }) => {
      const { stream, ...rest } = await doStream();
      const waiting = new Map<string, string>();
      type Part = typeof stream extends ReadableStream<infer P> ? P : never;
      const filter = new TransformStream<Part, Part>({
        transform(part, controller) {
          const release = (id: string, text: string) => {
            if (!text) return;
            const { text: safe, hidden } = redactAnswer(text);
            onHidden(hidden);
            controller.enqueue({ type: "text-delta", id, delta: safe });
          };
          // Whole lines are checked, so a number split across two pieces is still caught.
          if (part.type === "text-delta") {
            const text = (waiting.get(part.id) ?? "") + part.delta;
            const end = text.lastIndexOf("\n") + 1;
            waiting.set(part.id, text.slice(end));
            release(part.id, text.slice(0, end));
            return;
          }
          if (part.type === "text-end") {
            release(part.id, waiting.get(part.id) ?? "");
            waiting.delete(part.id);
          }
          controller.enqueue(part);
        },
      });
      return { stream: stream.pipeThrough(filter), ...rest };
    },
  };
}
