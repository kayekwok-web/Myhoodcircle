"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { currentViewer } from "@/lib/auth";
import { RuleError } from "@/lib/campaign-rules";
import {
  CATEGORIES,
  INCORPORATION_STATUSES,
  STATUSES,
  TEST_INBOX,
  type CampaignKey,
  type Category,
  type Incorporation,
  type Status,
} from "@/lib/constants";
import {
  cleanContactInput,
  deleteContact,
  getContactsByIds,
  insertContact,
  setCategory,
  setCorporateConfirmed,
  setIncorporation,
  updateContact,
  ValidationError,
} from "@/lib/contacts";
import { importContacts, type ImportResult } from "@/lib/contact-import";
import { createCampaign, findCampaign, updateCampaign } from "@/lib/campaigns";
import { detectIncorporation } from "@/lib/incorporation";
import { runSearch, type SearchOutcome } from "@/lib/crawler";
import {
  previewRecipients,
  renderPreview,
  sendTestEmail,
  startRun,
  queueStatus,
  stepQueue,
  type RecipientPreview,
  type QueueProgress,
} from "@/lib/sending";
import { resetTemplate, saveTemplate } from "@/lib/templates";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const NOT_AUTHORISED = { ok: false as const, error: "Not authorised." };

async function owner() {
  const viewer = await currentViewer();
  return viewer.ok ? viewer.viewer : null;
}

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = local ? "http" : (h.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  return `${proto === "http" ? "http" : "https"}://${host}`;
}

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof RuleError || error instanceof ValidationError) {
    return { ok: false, error: error.message };
  }
  console.error("outreach action failed:", error instanceof Error ? error.name : "unknown error");
  return { ok: false, error: "Something went wrong. Please try again." };
}

function asId(value: unknown): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new ValidationError("Invalid contact.");
  return n;
}

async function asCampaign(value: unknown): Promise<CampaignKey> {
  const found = await findCampaign(String(value));
  if (!found) throw new ValidationError("Unknown campaign.");
  return found.key;
}

function asIds(value: unknown): number[] {
  if (!Array.isArray(value) || value.length > 500) throw new ValidationError("Invalid selection.");
  return value.map(asId);
}

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");

export async function searchAction(input: {
  scope: string;
  collect: string;
  startIndex: number;
}): Promise<SearchOutcome> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const outcome = await runSearch({
      scope: String(input.scope ?? "").slice(0, 300),
      collect: String(input.collect ?? "").slice(0, 600),
      startIndex: Number(input.startIndex) || 1,
    });
    revalidatePath("/results");
    revalidatePath("/social");
    return outcome;
  } catch (error) {
    return fail(error);
  }
}

export type FormState = { ok: boolean; message: string } | null;

export async function addContactAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await owner())) return { ok: false, message: NOT_AUTHORISED.error };
  try {
    const input = cleanContactInput({
      category: text(fd, "category") as Category,
      name: text(fd, "name"),
      contact: text(fd, "contact"),
      source_url: text(fd, "source_url"),
      event_description: text(fd, "event_description"),
      notes: text(fd, "notes"),
    });
    const detected = input.category === "social" ? null : detectIncorporation({ name: input.name, url: input.source_url });
    const saved = await insertContact(
      input,
      detected ? { status: detected.status, signals: detected.note } : { status: "unknown", signals: "Social media account, never emailed. Incorporation not assessed." },
    );
    revalidatePath("/results");
    revalidatePath("/social");
    return saved
      ? { ok: true, message: "Contact added." }
      : { ok: false, message: "That contact already exists, so nothing was added." };
  } catch (error) {
    const r = fail(error);
    return { ok: false, message: r.error };
  }
}

export async function updateContactAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await owner())) return { ok: false, message: NOT_AUTHORISED.error };
  try {
    const id = asId(fd.get("id"));
    const status = text(fd, "status") as Status;
    if (!STATUSES.includes(status)) throw new ValidationError("Unknown status.");
    const input = cleanContactInput({
      category: text(fd, "category") as Category,
      name: text(fd, "name"),
      contact: text(fd, "contact"),
      source_url: text(fd, "source_url"),
      event_description: text(fd, "event_description"),
      notes: text(fd, "notes"),
    });
    const incorporation = text(fd, "incorporation_status") as Incorporation;
    if (!INCORPORATION_STATUSES.includes(incorporation)) throw new ValidationError("Unknown incorporation status.");
    await updateContact(id, input, {
      status,
      corporate_confirmed: fd.get("corporate_confirmed") === "on",
      incorporation_status: incorporation,
      incorporation_signals: text(fd, "incorporation_signals"),
    });
    revalidatePath("/results");
    revalidatePath("/social");
    revalidatePath("/campaigns");
    return { ok: true, message: "Saved." };
  } catch (error) {
    const r = fail(error);
    return { ok: false, message: r.error };
  }
}

export async function setCategoryAction(id: number, category: string): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    if (!CATEGORIES.includes(category as Category)) throw new ValidationError("Unknown category.");
    await setCategory(asId(id), category as Category);
    revalidatePath("/results");
    revalidatePath("/social");
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setCorporateAction(id: number, value: boolean): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    await setCorporateConfirmed(asId(id), value === true);
    revalidatePath("/results");
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setIncorporationAction(id: number, value: string): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    if (!INCORPORATION_STATUSES.includes(value as Incorporation)) throw new ValidationError("Unknown incorporation status.");
    await setIncorporation(asId(id), value as Incorporation);
    revalidatePath("/results");
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteContactAction(id: number): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    await deleteContact(asId(id));
    revalidatePath("/results");
    revalidatePath("/social");
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function saveTemplateAction(campaign: string, subject: string, body: string): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    await saveTemplate(await asCampaign(campaign), String(subject), String(body));
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function resetTemplateAction(campaign: string): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    await resetTemplate(await asCampaign(campaign));
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function createCampaignAction(name: string, description: string, category: string): Promise<ActionResult<{ key: string }>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const created = await createCampaign({ name: String(name), description: String(description), category: String(category) });
    revalidatePath("/campaigns");
    return { ok: true, key: created.key };
  } catch (error) {
    return fail(error);
  }
}

export async function updateCampaignAction(key: string, name: string, description: string, category: string): Promise<ActionResult> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    await updateCampaign(await asCampaign(key), { name: String(name), description: String(description), category: String(category) });
    revalidatePath("/campaigns");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function importContactsAction(rows: unknown): Promise<ActionResult<ImportResult>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    if (!Array.isArray(rows) || rows.length === 0) throw new ValidationError("Choose at least one row to add.");
    const result = await importContacts(
      rows.slice(0, 501).map((r) => {
        const row = (r ?? {}) as Record<string, unknown>;
        return {
          name: String(row.name ?? ""),
          contact: String(row.contact ?? ""),
          category: String(row.category ?? ""),
          source_url: String(row.source_url ?? ""),
          event_description: String(row.event_description ?? ""),
          notes: String(row.notes ?? ""),
        };
      }),
    );
    revalidatePath("/campaigns");
    revalidatePath("/results");
    return { ok: true, ...result };
  } catch (error) {
    return fail(error);
  }
}

export async function recipientEmailAction(
  campaign: string,
  contactId: number,
  subject: string,
  body: string,
): Promise<ActionResult<PreviewData & { to: string; name: string }>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const [contact] = await getContactsByIds([asId(contactId)]);
    if (!contact || contact.category === "social") throw new ValidationError("Unknown recipient.");
    const p = await renderPreview({
      campaign: await asCampaign(campaign),
      subject: String(subject),
      body: String(body),
      name: contact.name,
      to: contact.contact,
    });
    return { ok: true, subject: p.subject, html: p.html, text: p.text, headers: p.headers, to: contact.contact, name: contact.name };
  } catch (error) {
    return fail(error);
  }
}

export type PreviewData = { subject: string; html: string; text: string; headers: Record<string, string> };

export async function previewAction(campaign: string, subject: string, body: string): Promise<ActionResult<PreviewData>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const p = await renderPreview({ campaign: await asCampaign(campaign), subject: String(subject), body: String(body) });
    return { ok: true, subject: p.subject, html: p.html, text: p.text, headers: p.headers };
  } catch (error) {
    return fail(error);
  }
}

export async function testSendAction(
  campaign: string,
  subject: string,
  body: string,
  destination: "self" | "inbox" = "self",
): Promise<ActionResult<{ mode: string; result: string; detail: string; to: string }>> {
  const viewer = await owner();
  if (!viewer) return NOT_AUTHORISED;
  if (destination !== "self" && destination !== "inbox") return { ok: false, error: "Unknown test destination." };
  try {
    const out = await sendTestEmail({
      campaign: await asCampaign(campaign),
      subject: String(subject),
      body: String(body),
      to: destination === "inbox" ? TEST_INBOX : viewer.email,
      requestOrigin: await requestOrigin(),
    });
    revalidatePath("/log");
    return { ok: true, mode: out.mode, result: out.result, detail: out.detail, to: destination === "inbox" ? TEST_INBOX : viewer.email };
  } catch (error) {
    return fail(error);
  }
}

export async function previewRecipientsAction(
  campaign: string,
  ids: unknown,
  subject: string,
  body: string,
): Promise<ActionResult<RecipientPreview>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const p = await previewRecipients(await asCampaign(campaign), asIds(ids), { subject: String(subject), body: String(body) });
    return { ok: true, ...p };
  } catch (error) {
    return fail(error);
  }
}

export async function startRunAction(
  campaign: string,
  ids: unknown,
  subject: string,
  body: string,
): Promise<ActionResult<{ runId: number; total: number; mode: string }>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const run = await startRun({
      campaign: await asCampaign(campaign),
      ids: asIds(ids),
      subject: String(subject),
      body: String(body),
      requestOrigin: await requestOrigin(),
    });
    return { ok: true, ...run };
  } catch (error) {
    return fail(error);
  }
}

export async function stepQueueAction(): Promise<ActionResult<{ progress: QueueProgress }>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    const progress = await stepQueue();
    revalidatePath("/log");
    revalidatePath("/results");
    return { ok: true, progress };
  } catch (error) {
    return fail(error);
  }
}

export async function queueStatusAction(): Promise<ActionResult<{ progress: QueueProgress }>> {
  if (!(await owner())) return NOT_AUTHORISED;
  try {
    return { ok: true, progress: await queueStatus() };
  } catch (error) {
    return fail(error);
  }
}
