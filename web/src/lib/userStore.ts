/**
 * Per-user Shortlist & Tour/Interview Notes Persistence Adapter.
 *
 * - On Google Cloud Run: when USER_DATA_GCS_BUCKET is set, reads/writes
 *   `users/{sub}.json` directly in Google Cloud Storage (europe-west1) using
 *   Cloud Run's built-in Metadata Server token (~£0.01/mo, zero extra SDKs).
 * - In local development: stores safely in `../data/user-shortlists/{sub}.json`.
 */

import fs from "node:fs/promises";
import path from "node:path";

export interface StoredShortlistEntry {
  urn: string;
  slug: string;
  name: string;
  laName: string;
  sector: "state" | "independent";
  status:
    | "Considering"
    | "Open Day Booked"
    | "Applied"
    | "Interview Scheduled"
    | "Top Choice";
  visitDate: string;
  notes: string;
  checks: Record<string, boolean>;
}

const VALID_STATUSES = new Set([
  "Considering",
  "Open Day Booked",
  "Applied",
  "Interview Scheduled",
  "Top Choice",
]);

function safeSubId(sub: string): string {
  const clean = sub.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!clean || clean.length > 128) {
    throw new Error("Invalid user identifier");
  }
  return clean;
}

export function validateShortlistPayload(raw: unknown): StoredShortlistEntry[] {
  if (!Array.isArray(raw)) {
    throw new Error("Shortlist must be an array");
  }
  const out: StoredShortlistEntry[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const urn = typeof obj.urn === "string" ? obj.urn.trim() : "";
    const slug = typeof obj.slug === "string" ? obj.slug.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 180) : "";
    if (!/^\d{4,10}$/.test(urn) || !slug || !name) continue;

    const status =
      typeof obj.status === "string" && VALID_STATUSES.has(obj.status)
        ? (obj.status as StoredShortlistEntry["status"])
        : "Considering";

    const checks: Record<string, boolean> = {};
    if (obj.checks && typeof obj.checks === "object") {
      for (const [k, v] of Object.entries(obj.checks as Record<string, unknown>)) {
        if (k.length <= 40 && typeof v === "boolean") checks[k] = v;
      }
    }

    out.push({
      urn,
      slug: slug.slice(0, 120),
      name,
      laName: typeof obj.laName === "string" ? obj.laName.trim().slice(0, 80) : "",
      sector: obj.sector === "independent" ? "independent" : "state",
      status,
      visitDate: typeof obj.visitDate === "string" ? obj.visitDate.slice(0, 20) : "",
      notes: typeof obj.notes === "string" ? obj.notes.slice(0, 4000) : "",
      checks,
    });
  }
  return out;
}

async function getCloudRunAccessToken(): Promise<string> {
  const res = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" } }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch GCP metadata token (${res.status})`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

function getLocalStoreDir(): string {
  return path.resolve(process.cwd(), "../data/user-shortlists");
}

export async function readUserShortlist(
  sub: string
): Promise<StoredShortlistEntry[] | null> {
  const safeSub = safeSubId(sub);
  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const objectName = encodeURIComponent(`users/${safeSub}.json`);
    const res = await fetch(
      `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o/${objectName}?alt=media`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GCS read error (${res.status})`);
    const parsed = await res.json();
    return validateShortlistPayload(parsed);
  }

  const filePath = path.join(getLocalStoreDir(), `${safeSub}.json`);
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, "utf-8");
    return validateShortlistPayload(JSON.parse(raw));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function writeUserShortlist(
  sub: string,
  entries: StoredShortlistEntry[]
): Promise<void> {
  const safeSub = safeSubId(sub);
  const validated = validateShortlistPayload(entries);
  const body = JSON.stringify(validated, null, 2);
  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const objectName = encodeURIComponent(`users/${safeSub}.json`);
    const res = await fetch(
      `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${objectName}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body,
      }
    );
    if (!res.ok) throw new Error(`GCS write error (${res.status})`);
    return;
  }

  const dir = getLocalStoreDir();
  await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  const filePath = path.join(dir, `${safeSub}.json`);
  await fs.writeFile(/*turbopackIgnore: true*/ filePath, body, "utf-8");
}

export type ContactEnquiryStatus = "new" | "replied" | "archived";
export type ContactEmailDelivery = "sent" | "skipped_no_provider" | "failed";

export interface ContactEnquiryPayload {
  id: string;
  submittedAt: string;
  fullName: string;
  email: string;
  role: string;
  schoolOrUrn: string;
  subject: string;
  message: string;
  status?: ContactEnquiryStatus;
  emailDelivery?: ContactEmailDelivery;
  emailDeliveredTo?: string;
  emailError?: string;
  adminNote?: string;
  updatedAt?: string;
}

function getLocalContactDir(): string {
  return path.resolve(process.cwd(), "../data/contact-enquiries");
}

function normalizeEnquiry(raw: unknown): ContactEnquiryPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const submittedAt = typeof obj.submittedAt === "string" ? obj.submittedAt.trim() : "";
  const fullName = typeof obj.fullName === "string" ? obj.fullName : "";
  const email = typeof obj.email === "string" ? obj.email : "";
  if (!id || !submittedAt || !email) return null;

  const statusRaw = obj.status;
  const status: ContactEnquiryStatus =
    statusRaw === "replied" || statusRaw === "archived" ? statusRaw : "new";

  const deliveryRaw = obj.emailDelivery;
  const emailDelivery: ContactEmailDelivery | undefined =
    deliveryRaw === "sent" ||
    deliveryRaw === "skipped_no_provider" ||
    deliveryRaw === "failed"
      ? deliveryRaw
      : undefined;

  return {
    id,
    submittedAt,
    fullName,
    email,
    role: typeof obj.role === "string" ? obj.role : "Parent / Carer",
    schoolOrUrn: typeof obj.schoolOrUrn === "string" ? obj.schoolOrUrn : "",
    subject: typeof obj.subject === "string" ? obj.subject : "General Question",
    message: typeof obj.message === "string" ? obj.message : "",
    status,
    emailDelivery,
    emailDeliveredTo:
      typeof obj.emailDeliveredTo === "string" ? obj.emailDeliveredTo : undefined,
    emailError: typeof obj.emailError === "string" ? obj.emailError : undefined,
    adminNote: typeof obj.adminNote === "string" ? obj.adminNote : "",
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : undefined,
  };
}

export async function saveContactEnquiry(
  payload: ContactEnquiryPayload
): Promise<"gcs" | "local"> {
  const normalized: ContactEnquiryPayload = {
    ...payload,
    status: payload.status ?? "new",
    adminNote: payload.adminNote ?? "",
  };
  const body = JSON.stringify(normalized, null, 2);
  const dateFolder = normalized.submittedAt.slice(0, 10);
  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const objectName = encodeURIComponent(
      `contact-enquiries/${dateFolder}/${normalized.id}.json`
    );
    const res = await fetch(
      `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${objectName}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body,
      }
    );
    if (!res.ok) {
      throw new Error(`GCS contact write error (${res.status})`);
    }
    return "gcs";
  }

  const dir = getLocalContactDir();
  await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  const filePath = path.join(dir, `${dateFolder}-${normalized.id}.json`);
  await fs.writeFile(/*turbopackIgnore: true*/ filePath, body, "utf-8");
  return "local";
}

export async function listContactEnquiries(limit = 200): Promise<{
  enquiries: ContactEnquiryPayload[];
  storage: "gcs" | "local";
}> {
  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const listRes = await fetch(
      `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o?prefix=${encodeURIComponent("contact-enquiries/")}&maxResults=500`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!listRes.ok) {
      throw new Error(`GCS list contact enquiries error (${listRes.status})`);
    }
    const listJson = (await listRes.json()) as {
      items?: Array<{ name: string; timeCreated?: string }>;
    };
    const items = (listJson.items ?? [])
      .filter((it) => it.name.endsWith(".json"))
      .sort((a, b) => (b.timeCreated ?? b.name).localeCompare(a.timeCreated ?? a.name))
      .slice(0, limit);

    const enquiries: ContactEnquiryPayload[] = [];
    const batchSize = 12;
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      const fetched = await Promise.all(
        batch.map(async (it) => {
          try {
            const objRes = await fetch(
              `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(it.name)}?alt=media`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            if (!objRes.ok) return null;
            return normalizeEnquiry(await objRes.json());
          } catch {
            return null;
          }
        })
      );
      for (const item of fetched) {
        if (item) enquiries.push(item);
      }
    }

    enquiries.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return { enquiries, storage: "gcs" };
  }

  const dir = getLocalContactDir();
  let files: string[] = [];
  try {
    files = (await fs.readdir(/*turbopackIgnore: true*/ dir)).filter((f) =>
      f.endsWith(".json")
    );
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return { enquiries: [], storage: "local" };
    }
    throw err;
  }

  const sortedFiles = files.sort((a, b) => b.localeCompare(a)).slice(0, limit);
  const enquiries: ContactEnquiryPayload[] = [];
  for (const file of sortedFiles) {
    try {
      const raw = await fs.readFile(
        /*turbopackIgnore: true*/ path.join(dir, file),
        "utf-8"
      );
      const parsed = normalizeEnquiry(JSON.parse(raw));
      if (parsed) enquiries.push(parsed);
    } catch {
      // Skip malformed local JSON
    }
  }
  enquiries.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return { enquiries, storage: "local" };
}

export async function updateContactEnquiry(
  dateFolder: string,
  id: string,
  patch: { status?: ContactEnquiryStatus; adminNote?: string }
): Promise<ContactEnquiryPayload | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFolder) || !/^RS-[A-Z0-9]{4,16}$/.test(id)) {
    throw new Error("Invalid enquiry reference");
  }

  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();
  let existing: ContactEnquiryPayload | null = null;

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const objectName = encodeURIComponent(`contact-enquiries/${dateFolder}/${id}.json`);
    const getRes = await fetch(
      `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o/${objectName}?alt=media`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (getRes.status === 404) return null;
    if (!getRes.ok) throw new Error(`GCS contact read error (${getRes.status})`);
    existing = normalizeEnquiry(await getRes.json());
  } else {
    const filePath = path.join(getLocalContactDir(), `${dateFolder}-${id}.json`);
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, "utf-8");
      existing = normalizeEnquiry(JSON.parse(raw));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  if (!existing) return null;

  const updated: ContactEnquiryPayload = {
    ...existing,
    status: patch.status ?? existing.status ?? "new",
    adminNote:
      typeof patch.adminNote === "string"
        ? patch.adminNote.slice(0, 2000)
        : existing.adminNote ?? "",
    updatedAt: new Date().toISOString(),
  };

  await saveContactEnquiry(updated);
  return updated;
}

