import { NextRequest, NextResponse } from "next/server";
import { getServerSession, isAuthorizedAdminRequest } from "@/lib/auth";
import { getContactNotifyRecipient, isOutboundEmailConfigured } from "@/lib/mailer";
import {
  type ContactEnquiryStatus,
  listContactEnquiries,
  updateContactEnquiry,
} from "@/lib/userStore";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const sessionUser = await getServerSession();
  if (!isAuthorizedAdminRequest(request, sessionUser)) {
    return NextResponse.json(
      { error: sessionUser ? "Admin access required." : "Authentication required." },
      { status: sessionUser ? 403 : 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { enquiries, storage } = await listContactEnquiries(200);
    return NextResponse.json(
      {
        enquiries,
        storage,
        notifyTo: getContactNotifyRecipient(),
        emailConfigured: isOutboundEmailConfigured(),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("Failed to list contact enquiries:", err);
    return NextResponse.json(
      { error: "Unable to load contact enquiries." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const sessionUser = await getServerSession();
  if (!isAuthorizedAdminRequest(request, sessionUser)) {
    return NextResponse.json(
      { error: sessionUser ? "Admin access required." : "Authentication required." },
      { status: sessionUser ? 403 : 401, headers: NO_STORE_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  const dateFolder = typeof body.dateFolder === "string" ? body.dateFolder.trim() : "";
  const statusRaw = body.status;
  const status: ContactEnquiryStatus | undefined =
    statusRaw === "new" || statusRaw === "replied" || statusRaw === "archived"
      ? statusRaw
      : undefined;
  const adminNote = typeof body.adminNote === "string" ? body.adminNote : undefined;

  if (!id || !dateFolder) {
    return NextResponse.json(
      { error: "Missing enquiry id or dateFolder." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const updated = await updateContactEnquiry(dateFolder, id, { status, adminNote });
    if (!updated) {
      return NextResponse.json(
        { error: "Enquiry not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { ok: true, enquiry: updated },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("Failed to update contact enquiry:", err);
    return NextResponse.json(
      { error: "Unable to update enquiry." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
