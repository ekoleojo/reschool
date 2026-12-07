"use client";

import { useMemo, useState } from "react";
import type { ContactEnquiryPayload, ContactEnquiryStatus } from "@/lib/userStore";

interface AdminEnquiriesClientProps {
  initialEnquiries: ContactEnquiryPayload[];
  storage: "gcs" | "local";
  notifyTo: string;
  emailConfigured: boolean;
  adminEmail: string;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function csvEscape(val: string): string {
  const safe = val.replace(/"/g, '""');
  return `"${safe}"`;
}

export function AdminEnquiriesClient({
  initialEnquiries,
  storage,
  notifyTo,
  emailConfigured,
  adminEmail,
}: AdminEnquiriesClientProps) {
  const [enquiries, setEnquiries] = useState<ContactEnquiryPayload[]>(initialEnquiries);
  const [statusFilter, setStatusFilter] = useState<"all" | ContactEnquiryStatus>("all");
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const counts = useMemo(() => {
    let newCount = 0;
    let repliedCount = 0;
    let archivedCount = 0;
    for (const e of enquiries) {
      const s = e.status ?? "new";
      if (s === "replied") repliedCount += 1;
      else if (s === "archived") archivedCount += 1;
      else newCount += 1;
    }
    return { total: enquiries.length, newCount, repliedCount, archivedCount };
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enquiries.filter((item) => {
      const st = item.status ?? "new";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (q) {
        const hay =
          `${item.id} ${item.fullName} ${item.email} ${item.role} ${item.schoolOrUrn} ${item.subject} ${item.message} ${item.adminNote ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enquiries, statusFilter, query]);

  const refreshList = async () => {
    setRefreshing(true);
    setBannerError(null);
    try {
      const res = await fetch("/api/admin/enquiries", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { enquiries: ContactEnquiryPayload[] };
      setEnquiries(data.enquiries ?? []);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to refresh enquiries."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const patchEnquiry = async (
    item: ContactEnquiryPayload,
    patch: { status?: ContactEnquiryStatus; adminNote?: string }
  ) => {
    setSavingId(item.id);
    setBannerError(null);
    try {
      const res = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          dateFolder: item.submittedAt.slice(0, 10),
          ...patch,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error ?? `Failed to update (${res.status})`);
      }
      const data = (await res.json()) as { enquiry: ContactEnquiryPayload };
      setEnquiries((prev) =>
        prev.map((row) => (row.id === item.id ? data.enquiry : row))
      );
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Unable to save update."
      );
    } finally {
      setSavingId(null);
    }
  };

  const exportCsv = () => {
    const header = [
      "Reference",
      "SubmittedAt",
      "Status",
      "FullName",
      "Email",
      "Role",
      "SchoolOrURN",
      "Subject",
      "Message",
      "EmailDelivery",
      "AdminNote",
    ];
    const rows = filtered.map((e) =>
      [
        e.id,
        e.submittedAt,
        e.status ?? "new",
        e.fullName,
        e.email,
        e.role,
        e.schoolOrUrn,
        e.subject,
        e.message,
        e.emailDelivery ?? "stored_only",
        e.adminNote ?? "",
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reschool-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg">
      {/* Header Banner */}
      <section className="panel stack-sm">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div className="badge badge-navy">Admin Backend · Protected</div>
            <h1 className="page-title serif" style={{ marginTop: 6 }}>
              Contact Enquiries Inbox
            </h1>
            <p className="page-subtitle" style={{ marginTop: 4 }}>
              Signed in as <strong>{adminEmail}</strong> · Durable store:{" "}
              <strong>{storage === "gcs" ? "Google Cloud Storage (Private Bucket)" : "Local Data Folder"}</strong>{" "}
              · Notification target: <strong className="mono">{notifyTo}</strong>
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void refreshList()}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              Export CSV ({filtered.length})
            </button>
          </div>
        </div>

        {!emailConfigured && (
          <div className="callout callout-warning" style={{ marginTop: 8 }}>
            <strong>Outbound email API key not configured yet:</strong> Submissions are being
            recorded durably in storage, and will automatically forward to{" "}
            <span className="mono">{notifyTo}</span> as soon as{" "}
            <code className="mono">RESEND_API_KEY</code> is added to Cloud Run environment
            variables.
          </div>
        )}

        {bannerError && (
          <div className="callout callout-warning" role="alert">
            {bannerError}
          </div>
        )}
      </section>

      {/* Summary KPIs */}
      <div className="stat-grid-4">
        <div className="panel">
          <div className="stat-label">Total Enquiries</div>
          <div className="stat-value mono">{counts.total}</div>
        </div>
        <div className="panel">
          <div className="stat-label">New / Needs Reply</div>
          <div className="stat-value mono" style={{ color: "#157355" }}>
            {counts.newCount}
          </div>
        </div>
        <div className="panel">
          <div className="stat-label">Replied</div>
          <div className="stat-value mono">{counts.repliedCount}</div>
        </div>
        <div className="panel">
          <div className="stat-label">Email Forwarding</div>
          <div className="stat-value" style={{ fontSize: 16 }}>
            {emailConfigured ? `Active → ${notifyTo}` : "Pending API Key"}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <section className="panel" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
        <div className="segmented segmented-compact" role="group" aria-label="Filter by status">
          {(["all", "new", "replied", "archived"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`seg-btn ${statusFilter === st ? "active" : ""}`}
            >
              {st === "all"
                ? `All (${counts.total})`
                : st === "new"
                  ? `New (${counts.newCount})`
                  : st === "replied"
                    ? `Replied (${counts.repliedCount})`
                    : `Archived (${counts.archivedCount})`}
            </button>
          ))}
        </div>

        <input
          type="text"
          className="input"
          style={{ maxWidth: 320 }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email, URN, or message..."
          aria-label="Search enquiries"
        />
      </section>

      {/* Enquiries List */}
      {filtered.length === 0 ? (
        <section className="panel" style={{ textAlign: "center", padding: "36px 20px" }}>
          <p style={{ margin: 0, fontWeight: 600 }}>No contact enquiries match this view.</p>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--ink-muted)" }}>
            New submissions from /contact will appear here automatically and forward to{" "}
            <span className="mono">{notifyTo}</span>.
          </p>
        </section>
      ) : (
        <div className="stack-md">
          {filtered.map((item) => {
            const st = item.status ?? "new";
            const draftNote =
              noteDrafts[item.id] !== undefined
                ? noteDrafts[item.id]
                : (item.adminNote ?? "");
            const replyMailto = `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Re: [ReSchool ${item.id}] ${item.subject}`)}`;

            return (
              <article key={item.id} className="panel stack-sm">
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {item.id}
                    </span>
                    <span
                      className={`badge ${
                        st === "new"
                          ? "badge-success"
                          : st === "replied"
                            ? "badge-navy"
                            : ""
                      }`}
                    >
                      {st === "new" ? "New" : st === "replied" ? "Replied" : "Archived"}
                    </span>
                    <span className="badge">{item.subject}</span>
                    <span className="badge">{item.role}</span>
                    {item.emailDelivery === "sent" && (
                      <span className="badge badge-success">
                        Emailed → {item.emailDeliveredTo ?? notifyTo}
                      </span>
                    )}
                    {item.emailDelivery === "failed" && (
                      <span className="badge badge-warning" title={item.emailError}>
                        Email failed (stored safely)
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                    {formatTimestamp(item.submittedAt)}
                  </span>
                </div>

                <div style={{ fontSize: 14 }}>
                  <strong>{item.fullName}</strong>{" "}
                  <a href={replyMailto} className="link-inline mono" style={{ fontSize: 13 }}>
                    &lt;{item.email}&gt;
                  </a>
                  {item.schoolOrUrn && (
                    <span style={{ color: "var(--ink-secondary)", marginLeft: 10 }}>
                      · School / URN: <strong>{item.schoolOrUrn}</strong>
                    </span>
                  )}
                </div>

                <div
                  style={{
                    background: "#f6f9f7",
                    border: "1px solid #e1ebe6",
                    borderRadius: 10,
                    padding: "12px 14px",
                    fontSize: 14,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {item.message}
                </div>

                {/* Internal Note + Quick Actions */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    paddingTop: 6,
                    borderTop: "1px solid var(--border-hairline)",
                  }}
                >
                  <div style={{ display: "flex", flex: 1, minWidth: 220, gap: 6 }}>
                    <input
                      type="text"
                      className="input"
                      style={{ height: 34, fontSize: 12.5 }}
                      value={draftNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Add internal note..."
                      aria-label={`Internal note for ${item.id}`}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={savingId === item.id || draftNote === (item.adminNote ?? "")}
                      onClick={() => void patchEnquiry(item, { adminNote: draftNote })}
                    >
                      Save Note
                    </button>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <a href={replyMailto} className="btn btn-primary btn-sm">
                      Reply via Email →
                    </a>
                    {st !== "replied" && (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={savingId === item.id}
                        onClick={() => void patchEnquiry(item, { status: "replied" })}
                      >
                        Mark Replied
                      </button>
                    )}
                    {st !== "archived" ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={savingId === item.id}
                        onClick={() => void patchEnquiry(item, { status: "archived" })}
                      >
                        Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={savingId === item.id}
                        onClick={() => void patchEnquiry(item, { status: "new" })}
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
