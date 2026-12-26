import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";

/** 32 random bytes, kept only in the hosting settings. Without it, stored keys are useless to anyone who copies them. */
function getMasterKey(): Buffer | null {
  const value = process.env.APP_ENCRYPTION_KEY?.trim();
  if (!value) return null;
  const key = Buffer.from(value, "base64");
  return key.length === 32 ? key : null;
}

export const canStoreSecrets = () => getMasterKey() !== null;

/** Encrypts with AES-256-GCM. `purpose` ties the result to one company and use, so it cannot be moved to another. */
export function sealSecret(secret: string, purpose: string): string {
  const key = getMasterKey();
  if (!key) throw new Error("APP_ENCRYPTION_KEY is not set.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(purpose));
  const sealed = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), sealed]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

/** Returns null when the text was changed, belongs to another company or was sealed with a different key. */
export function openSecret(sealed: string, purpose: string): string | null {
  const key = getMasterKey();
  const [version, iv, tag, body] = sealed.split(".");
  if (!key || version !== VERSION || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 })
      .setAAD(Buffer.from(purpose))
      .setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export const aiKeyPurpose = (organisationId: string, provider: string) => `ai:${organisationId}:${provider}`;
export const integrationPurpose = (organisationId: string, kind: string) => `integration:${organisationId}:${kind}`;
