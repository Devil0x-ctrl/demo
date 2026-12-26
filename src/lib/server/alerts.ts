import "server-only";

import { isWebhook } from "@/lib/hr/alerts";

/** Posts one short message. Teams needs an Adaptive Card since its older connectors were retired. */
export async function postAlert(kind: string, webhook: string, text: string, link: string): Promise<boolean> {
  if (!isWebhook(kind, webhook)) return false;
  const body =
    kind === "slack"
      ? { text: `${text} <${link}|Open it>` }
      : {
          type: "message",
          attachments: [
            {
              contentType: "application/vnd.microsoft.card.adaptive",
              content: {
                $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
                type: "AdaptiveCard",
                version: "1.4",
                body: [{ type: "TextBlock", text, wrap: true }],
                actions: [{ type: "Action.OpenUrl", title: "Open it", url: link }],
              },
            },
          ],
        };
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return Boolean(response?.ok);
}

export const siteUrl = (request: Request) => process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin;
