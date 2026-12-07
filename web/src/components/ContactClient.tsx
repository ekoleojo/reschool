"use client";

import { useState } from "react";
import { CONTACT_EMAILS } from "@/lib/site";

const ROLE_OPTIONS = [
  "Parent / Carer",
  "Teacher / School Staff",
  "School Leader / MAT",
  "Researcher / Journalist",
  "Other",
] as const;

const SUBJECT_OPTIONS = [
  "General Question",
  "Data / School Profile Query",
  "Feedback / Feature Request",
  "Press / Partnership",
] as const;

export function ContactClient() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>(ROLE_OPTIONS[0]);
  const [schoolOrUrn, setSchoolOrUrn] = useState("");
  const [subject, setSubject] = useState<string>(SUBJECT_OPTIONS[0]);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          role,
          schoolOrUrn,
          subject,
          message,
          website,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; referenceId?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Something went wrong. Please email contact@reschool.uk directly.");
      } else {
        setSubmittedRef(data.referenceId ?? "RS-RECEIVED");
        setFullName("");
        setEmail("");
        setSchoolOrUrn("");
        setMessage("");
      }
    } catch {
      setError("Network error sending your message. Please email contact@reschool.uk directly.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="stack-md">
        <div className="callout callout-info">
          <strong>Message received (Ref: {submittedRef}).</strong> Thank you for contacting
          ReSchool. We aim to respond to all messages within 1–2 working days.
        </div>
        <div>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setSubmittedRef(null)}
          >
            Send Another Message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="stack-md" noValidate>
      {/* Hidden honeypot field */}
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {error && (
        <div className="callout callout-warning" role="alert">
          <strong>Please check your message:</strong> {error}
        </div>
      )}

      <div className="stat-grid-2">
        <div className="form-field">
          <label htmlFor="contact-fullname" className="form-label">
            Full Name *
          </label>
          <input
            id="contact-fullname"
            type="text"
            className="input"
            required
            placeholder="e.g. Sarah Patel"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="contact-email" className="form-label">
            Email Address *
          </label>
          <input
            id="contact-email"
            type="email"
            className="input"
            required
            placeholder="you@example.co.uk"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      <div className="stat-grid-2">
        <div className="form-field">
          <label htmlFor="contact-role" className="form-label">
            I am a…
          </label>
          <select
            id="contact-role"
            className="select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="contact-school-urn" className="form-label">
            School Name or 6-Digit URN (Optional)
          </label>
          <input
            id="contact-school-urn"
            type="text"
            className="input"
            placeholder="e.g. Ashcroft Technology Academy or 135316"
            value={schoolOrUrn}
            onChange={(e) => setSchoolOrUrn(e.target.value)}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="contact-subject" className="form-label">
          Subject
        </label>
        <select
          id="contact-subject"
          className="select"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        >
          {SUBJECT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="contact-message" className="form-label">
          Message *
        </label>
        <textarea
          id="contact-message"
          className="textarea"
          rows={5}
          required
          placeholder="Tell us how we can help. For data queries, please include the school's 6-digit URN if known."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <button
          id="btn-contact-submit"
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
        >
          {submitting ? "Sending…" : "Send Message"}
        </button>
        <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
          Or email{" "}
          <a
            href={`mailto:${CONTACT_EMAILS.hello}`}
            style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
          >
            {CONTACT_EMAILS.hello}
          </a>{" "}
          directly.
        </span>
      </div>
    </form>
  );
}
