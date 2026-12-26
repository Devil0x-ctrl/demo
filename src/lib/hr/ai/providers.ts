/** The AI companies a customer can connect. Addresses are fixed, so a key can never be sent anywhere else. */
export const AI_PROVIDERS = {
  anthropic: { label: "Anthropic (Claude)", keyUrl: "https://platform.claude.com/settings/keys" },
  openai: { label: "OpenAI (ChatGPT)", keyUrl: "https://platform.openai.com/api-keys" },
  google: { label: "Google (Gemini)", keyUrl: "https://aistudio.google.com/apikey" },
  mistral: { label: "Mistral", keyUrl: "https://console.mistral.ai/api-keys" },
  xai: { label: "xAI (Grok)", keyUrl: "https://console.x.ai" },
  groq: { label: "Groq", keyUrl: "https://console.groq.com/keys" },
  openrouter: { label: "OpenRouter (many models)", keyUrl: "https://openrouter.ai/settings/keys" },
} as const;

export type AiProvider = keyof typeof AI_PROVIDERS;

export const isAiProvider = (value: unknown): value is AiProvider =>
  typeof value === "string" && Object.hasOwn(AI_PROVIDERS, value);

export const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{1,119}$/;
/** Keys are plain printable text. This also stops line breaks from reaching a request header. */
export const KEY_PATTERN = /^[\x21-\x7e]{16,400}$/;
