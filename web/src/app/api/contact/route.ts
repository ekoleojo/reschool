import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sendContactNotificationEmail } from "@/lib/mailer";
import { saveContactEnquiry } from "@/lib/userStore";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set([
  "Parent / Carer",
  "Teacher / School Staff",
  "School Leader / MAT",
  "Researcher / Journalist",
  "Other",
]);

const ALLOWED_SUBJECTS = new Set([
  "General Question",
  "Data / School Profile Query",
  "Feedback / Feature Request",
  "Press / Partnership",
]);

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store, private" };

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400, headers }
    );
  }

  // Silent honeypot check for automated spam bots
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true, referenceId: "RS-ACCEPTED" }, { headers });
  }

  const fullName =
    typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : "";
  const email =
    typeof body.email === "string" ? body.email.trim().slice(0, 160) : "";
  const role =
    typeof body.role === "string" && ALLOWED_ROLES.has(body.role)
      ? body.role
      : "Parent / Carer";
  const schoolOrUrn =
    typeof body.schoolOrUrn === "string"
      ? body.schoolOrUrn.trim().slice(0, 120)
      : "";
  const subject =
    typeof body.subject === "string" && ALLOWED_SUBJECTS.has(body.subject)
      ? body.subject
      : "General Question";
  const message =
    typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";

  if (fullName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your full name." },
      { status: 400, headers }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400, headers }
    );
  }
  if (message.length < 10) {
    return NextResponse.json(
      { error: "Please include at least 10 characters in your message." },
      { status: 400, headers }
    );
  }

  const refId = `RS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const submittedAt = new Date().toISOString();

  const baseEnquiry = {
    id: refId,
    submittedAt,
    fullName,
    email,
    role,
    schoolOrUrn,
    subject,
    message,
  };

  // Forward to contact@reschool.uk (never throws; delivery status is logged on the stored record)
  const mailResult = await sendContactNotificationEmail(baseEnquiry);
  if (mailResult.status === "failed") {
    console.error("Contact notification email failed:", mailResult.error);
  }

  try {
    await saveContactEnquiry({
      ...baseEnquiry,
      status: "new",
      emailDelivery: mailResult.status,
      emailDeliveredTo: mailResult.to,
      emailError: mailResult.error,
    });
  } catch (err) {
    console.error("Failed to save contact enquiry:", err);
    return NextResponse.json(
      {
        error:
          "We could not record your message automatically. Please email contact@reschool.uk directly.",
      },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { ok: true, referenceId: refId, submittedAt },
    { status: 200, headers }
  );
}
