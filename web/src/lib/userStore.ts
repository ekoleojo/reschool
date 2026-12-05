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

export interface ContactEnquiryPayload {
  id: string;
  submittedAt: string;
  fullName: string;
  email: string;
  role: string;
  schoolOrUrn: string;
  subject: string;
  message: string;
}

export async function saveContactEnquiry(
  payload: ContactEnquiryPayload
): Promise<"gcs" | "local"> {
  const body = JSON.stringify(payload, null, 2);
  const dateFolder = payload.submittedAt.slice(0, 10);
  const bucket = process.env.USER_DATA_GCS_BUCKET?.trim();

  if (bucket) {
    const token = await getCloudRunAccessToken();
    const objectName = encodeURIComponent(
      `contact-enquiries/${dateFolder}/${payload.id}.json`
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

  const dir = path.resolve(process.cwd(), "../data/contact-enquiries");
  await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  const filePath = path.join(dir, `${dateFolder}-${payload.id}.json`);
  await fs.writeFile(/*turbopackIgnore: true*/ filePath, body, "utf-8");
  return "local";
}

