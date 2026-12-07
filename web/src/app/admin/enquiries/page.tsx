import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminEnquiriesClient } from "@/components/AdminEnquiriesClient";
import { getAdminEmails, getServerSession, isAdminEmail } from "@/lib/auth";
import { getContactNotifyRecipient, isOutboundEmailConfigured } from "@/lib/mailer";
import { listContactEnquiries } from "@/lib/userStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Enquiries Admin",
  robots: { index: false, follow: false },
};

export default async function AdminEnquiriesPage() {
  const sessionUser = await getServerSession();
  if (!sessionUser) {
    redirect("/signin?returnTo=/admin/enquiries");
  }

  const configuredAdmins = getAdminEmails();
  if (!isAdminEmail(sessionUser.email)) {
    return (
      <div className="stack-lg" style={{ maxWidth: 640, margin: "24px auto" }}>
        <section className="panel stack-sm">
          <div className="badge badge-warning">403 · Admin Access Required</div>
          <h1 className="page-title serif" style={{ marginTop: 4 }}>
            You are not authorised to view contact enquiries
          </h1>
          <p style={{ margin: 0, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
            You are currently signed in as <strong>{sessionUser.email}</strong>.
            {configuredAdmins.length === 0 ? (
              <>
                {" "}
                No <code className="mono">ADMIN_EMAILS</code> environment variable is set on this
                deployment yet. Add your Google account email to{" "}
                <code className="mono">ADMIN_EMAILS</code> in Cloud Run to unlock this inbox.
              </>
            ) : (
              " This account is not listed in the authorised admin emails for ReSchool."
            )}
          </p>
          <div style={{ paddingTop: 8 }}>
            <Link href="/" className="btn btn-soft btn-sm">
              ← Back to Explore
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const { enquiries, storage } = await listContactEnquiries(200);

  return (
    <AdminEnquiriesClient
      initialEnquiries={enquiries}
      storage={storage}
      notifyTo={getContactNotifyRecipient()}
      emailConfigured={isOutboundEmailConfigured()}
      adminEmail={sessionUser.email}
    />
  );
}
