import { CONTACT_EMAILS, getSiteUrl } from "./site";

export interface ContactEmailInput {
  id: string;
  submittedAt: string;
  fullName: string;
  email: string;
  role: string;
  schoolOrUrn: string;
  subject: string;
  message: string;
}

export interface ContactEmailResult {
  status: "sent" | "skipped_no_provider" | "failed";
  to: string;
  providerId?: string;
  error?: string;
}

export function getContactNotifyRecipient(): string {
  return process.env.CONTACT_NOTIFY_TO?.trim() || CONTACT_EMAILS.contact;
}

export function isOutboundEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sends a contact enquiry notification email via Resend HTTP API (zero SDKs).
 * Never throws so database/GCS persistence always succeeds even if email fails.
 */
export async function sendContactNotificationEmail(
  enquiry: ContactEmailInput
): Promise<ContactEmailResult> {
  const to = getContactNotifyRecipient();
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    return {
      status: "skipped_no_provider",
      to,
      error: "RESEND_API_KEY is not configured in environment.",
    };
  }

  const from =
    process.env.EMAIL_FROM?.trim() || "ReSchool Contact <onboarding@resend.dev>";
  const adminUrl = `${getSiteUrl()}/admin/enquiries`;
  const subjectLine = `[ReSchool ${enquiry.id}] ${enquiry.subject} — ${enquiry.fullName}`;

  const textBody = [
    `New contact form enquiry on ReSchool.uk`,
    ``,
    `Reference: ${enquiry.id}`,
    `Submitted: ${enquiry.submittedAt}`,
    `From: ${enquiry.fullName} <${enquiry.email}>`,
    `Role: ${enquiry.role}`,
    enquiry.schoolOrUrn ? `School / URN: ${enquiry.schoolOrUrn}` : null,
    `Subject: ${enquiry.subject}`,
    ``,
    `Message:`,
    enquiry.message,
    ``,
    `---`,
    `Reply directly to this email to respond to ${enquiry.fullName}, or manage all enquiries at:`,
    adminUrl,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; color: #142230;">
      <div style="background: #12293e; color: #ffffff; padding: 16px 20px; border-radius: 10px 10px 0 0;">
        <div style="font-size: 12px; opacity: 0.8; letter-spacing: 0.04em; text-transform: uppercase;">ReSchool.uk Contact Enquiry</div>
        <div style="font-size: 17px; font-weight: 700; margin-top: 4px;">${escapeHtml(enquiry.subject)} (${escapeHtml(enquiry.id)})</div>
      </div>
      <div style="border: 1px solid #dde4e0; border-top: none; padding: 20px; border-radius: 0 0 10px 10px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; margin-bottom: 16px;">
          <tr><td style="padding: 5px 0; color: #5b6c7a; width: 120px;">From</td><td style="padding: 5px 0; font-weight: 600;">${escapeHtml(enquiry.fullName)} &lt;${escapeHtml(enquiry.email)}&gt;</td></tr>
          <tr><td style="padding: 5px 0; color: #5b6c7a;">Role</td><td style="padding: 5px 0;">${escapeHtml(enquiry.role)}</td></tr>
          ${enquiry.schoolOrUrn ? `<tr><td style="padding: 5px 0; color: #5b6c7a;">School / URN</td><td style="padding: 5px 0;">${escapeHtml(enquiry.schoolOrUrn)}</td></tr>` : ""}
          <tr><td style="padding: 5px 0; color: #5b6c7a;">Submitted</td><td style="padding: 5px 0;">${escapeHtml(enquiry.submittedAt)}</td></tr>
        </table>
        <div style="background: #f5f8f6; border: 1px solid #dfeae4; border-radius: 8px; padding: 14px; font-size: 14px; line-height: 1.55; white-space: pre-wrap;">${escapeHtml(enquiry.message)}</div>
        <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid #e7ece9; font-size: 12.5px; color: #5b6c7a;">
          Hit <strong>Reply</strong> to email ${escapeHtml(enquiry.fullName)} directly, or open the backend inbox at
          <a href="${escapeHtml(adminUrl)}" style="color: #157355; font-weight: 600;">${escapeHtml(adminUrl)}</a>.
        </div>
      </div>
    </div>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: enquiry.email,
        subject: subjectLine,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!res.ok) {
      const errText = (await res.text()).slice(0, 300);
      return {
        status: "failed",
        to,
        error: `Resend API ${res.status}: ${errText}`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return {
      status: "sent",
      to,
      providerId: data.id,
    };
  } catch (err) {
    return {
      status: "failed",
      to,
      error: err instanceof Error ? err.message : "Network error sending email",
    };
  }
}
