import { todayKey } from "../format";
import { createDemoStore, DEMO_PORTAL_KEY, readDemoCompany } from "../store";
import type { WorkRecord } from "../types";
import {
  buildPortal,
  type Portal,
  type PortalAction,
  type PortalAnswer,
  type PortalKind,
  type PortalLink,
  type PortalPhoto,
  type PortalSource,
  portalChange,
  type RecordNote,
} from "./portal";

interface Saved {
  notes: RecordNote[];
  photos: PortalPhoto[];
}

export function readDemoPortal(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_PORTAL_KEY) ?? "{}") as Partial<Saved>;
    return { notes: saved.notes ?? [], photos: saved.photos ?? [] };
  } catch {
    return { notes: [], photos: [] };
  }
}

export function writeDemoPortal(saved: Saved) {
  try {
    localStorage.setItem(DEMO_PORTAL_KEY, JSON.stringify(saved));
  } catch {
    // Browsers can block or run out of storage. The demo then lasts until the page is reloaded.
  }
}

/** Demo links are easy to read, because they open made-up records in the visitor's own browser and nothing else. */
export const demoToken = (kind: PortalKind, id: string) => `demo-${kind}-${id}`;

export function readDemoToken(token: string): PortalLink | null {
  const match = /^demo-(tenant|landlord|trade)-([\w-]{1,80})$/.exec(token);
  if (!match) return null;
  const kind = match[1] as PortalKind;
  return {
    id: token,
    kind,
    token,
    record_id: kind === "landlord" ? null : match[2],
    customer_id: kind === "landlord" ? match[2] : null,
    expires_at: "",
  };
}

async function readSource(): Promise<PortalSource> {
  const data = await createDemoStore("demo-user").load();
  return {
    records: data.industry_records as WorkRecord[],
    customers: data.customers,
    billing: data.billing_profiles[0],
    company: readDemoCompany(),
    ...readDemoPortal(),
  };
}

export async function openDemoPortal(link: PortalLink): Promise<Portal | null> {
  return buildPortal(link, await readSource());
}

export async function actInDemo(link: PortalLink, action: PortalAction, target: string | null, answer: PortalAnswer) {
  const source = await readSource();
  const change = portalChange(link, source, action, target, answer, todayKey());
  const store = createDemoStore("demo-user");
  await store.load();
  let recordId = change.note.record_id;
  if (change.created) {
    const [created] = await store.insert("industry_records", [
      { ...change.created, module: "repairs", customer_id: null },
    ]);
    recordId = created.id;
  } else if (change.updated) {
    const { id, ...changes } = change.updated;
    await store.update("industry_records", id, changes);
  }
  if (!recordId) return;
  writeDemoPortal({
    photos: [
      ...source.photos,
      ...change.photos.map((image) => ({ id: crypto.randomUUID(), record_id: recordId as string, image })),
    ],
    notes: [
      ...source.notes,
      {
        id: crypto.randomUUID(),
        record_id: recordId,
        author_kind: link.kind,
        author_name: change.note.author_name,
        body: change.note.body,
        shared_with: [link.kind],
        link_id: link.id,
        created_at: new Date().toISOString(),
      },
    ],
  });
}
