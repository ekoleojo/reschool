"use client";

import Link from "next/link";
import { useAppContext, type ShortlistStatus } from "./CompareContext";

const STATUS_OPTIONS: ShortlistStatus[] = [
  "Considering",
  "Open Day Booked",
  "Applied",
  "Interview Scheduled",
  "Top Choice",
];

const PARENT_CHECKLIST = [
  { key: "admissions", label: "Checked catchment / admissions oversubscription" },
  { key: "visit", label: "Attended open evening / school tour" },
  { key: "send", label: "Reviewed SEND, inclusion & behaviour policy" },
  { key: "curriculum", label: "Checked GCSE subject breadth & 6th Form pathway" },
];

const STUDENT_CHECKLIST = [
  { key: "alevels", label: "Checked A-Level subjects, average grade & entry requirements" },
  { key: "dest", label: "Reviewed Russell Group / university & apprenticeship destinations" },
  { key: "visit", label: "Booked Sixth Form open evening / taster day" },
  { key: "pastoral", label: "Reviewed student wellbeing, attendance & Ofsted report" },
];

const TEACHER_CHECKLIST = [
  { key: "workforce", label: "Checked PTR, mean salary & supply spend signal" },
  { key: "finance", label: "Reviewed FBIT financial reserves & stability" },
  { key: "trust", label: "Researched MAT leadership & sister schools" },
  { key: "interview", label: "Prepared data-backed interview questions" },
];

export function ShortlistClient() {
  const { user, syncStatus, persona, shortlist, updateShortlist, removeShortlist } =
    useAppContext();

  const checklistItems =
    persona === "teacher"
      ? TEACHER_CHECKLIST
      : persona === "student"
        ? STUDENT_CHECKLIST
        : PARENT_CHECKLIST;
  const compareHref =
    shortlist.length > 0
      ? `/compare?urns=${shortlist
          .slice(0, 4)
          .map((s) => s.urn)
          .join(",")}`
      : "/compare";

  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">
            {persona === "teacher"
              ? "Mylist · Saved Schools & Interview Notes"
              : persona === "student"
                ? "Mylist · Sixth Form & GCSE Shortlist"
                : "Mylist · Saved Schools & Tour Notes"}
          </h1>
          <p className="hero-lead">
            {persona === "teacher"
              ? "Track target schools, interview dates, workforce/MAT research checklists, and questions for leadership panels."
              : persona === "student"
                ? "Track your target Sixth Forms and secondary schools, open evenings, A-Level entry requirements, and university destinations."
                : "Organise your shortlisted secondary schools ahead of the 31 October application deadline with open evening notes and checklists."}
          </p>
        </div>
        <div className="card-actions no-print">
          {shortlist.length >= 2 && (
            <Link href={compareHref} className="btn btn-primary btn-sm">
              Compare Mylist ({Math.min(4, shortlist.length)}) →
            </Link>
          )}
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>
            Print Briefing Pack
          </button>
        </div>
      </section>

      {/* Google Account Sync Status Banner */}
      <div className="callout callout-info no-print" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        {user ? (
          <>
            <span>
              <strong>Cloud Sync Active ({user.email}):</strong> Your shortlist, dates, checklists,
              and notes automatically sync across devices.
            </span>
            <span className={`pill ${syncStatus === "error" ? "pill-warning" : "pill-success"}`}>
              {syncStatus === "syncing"
                ? "Syncing…"
                : syncStatus === "error"
                  ? "Sync paused"
                  : "✓ Synced"}
            </span>
          </>
        ) : (
          <>
            <span>
              <strong>Saved in this browser only:</strong> Sign in with your Google email to sync
              your shortlist and notes across phone and desktop.
            </span>
            <Link href="/signin?returnTo=/shortlist" className="btn btn-primary btn-sm">
              Sign in with Google →
            </Link>
          </>
        )}
      </div>

      {shortlist.length === 0 ? (
        <section className="panel" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Your shortlist is empty</h2>
          <p style={{ margin: "0 0 16px", color: "var(--ink-secondary)", fontSize: 13.5 }}>
            Click <strong>☆ Save</strong> on any school card or profile to track tour dates,
            checklists, and notes here.
          </p>
          <Link href="/" className="btn btn-primary">
            Explore England Secondary Schools
          </Link>
        </section>
      ) : (
        <section className="stack-md">
          {shortlist.map((entry) => {
            const doneCount = checklistItems.filter((c) => entry.checks[c.key]).length;
            return (
              <article key={entry.urn} className="panel stack-md">
                <div className="school-card-top">
                  <div>
                    <div className="school-title-row">
                      <Link href={`/school/${entry.slug}`} className="school-name">
                        {entry.name}
                      </Link>
                      <span className="pill pill-neutral mono">URN {entry.urn}</span>
                      <span className="pill pill-navy">{entry.status}</span>
                    </div>
                    <p className="school-subline" style={{ marginBottom: 0 }}>
                      {entry.laName} · {entry.sector === "independent" ? "Independent" : "State-Funded"} ·{" "}
                      Checklist: {doneCount}/{checklistItems.length} complete
                    </p>
                  </div>

                  <div className="card-actions no-print">
                    <Link href={`/school/${entry.slug}`} className="btn btn-soft btn-sm">
                      View Profile →
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => removeShortlist(entry.urn)}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="profile-grid">
                  {/* Status, Date & Notes */}
                  <div className="stack-md">
                    <div className="stat-grid-2">
                      <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                        Stage / Status
                        <select
                          className="select"
                          style={{ marginTop: 4 }}
                          value={entry.status}
                          onChange={(e) =>
                            updateShortlist(entry.urn, {
                              status: e.target.value as ShortlistStatus,
                            })
                          }
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                        {persona === "teacher" ? "Interview / Visit Date" : "Open Day / Tour Date"}
                        <input
                          type="date"
                          className="input"
                          style={{ marginTop: 4 }}
                          value={entry.visitDate}
                          onChange={(e) =>
                            updateShortlist(entry.urn, { visitDate: e.target.value })
                          }
                        />
                      </label>
                    </div>

                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {persona === "teacher"
                        ? "Recruitment Research & Panel Questions"
                        : "Open Evening Impressions & Family Notes"}
                      <textarea
                        rows={4}
                        value={entry.notes}
                        onChange={(e) => updateShortlist(entry.urn, { notes: e.target.value })}
                        placeholder={
                          persona === "teacher"
                            ? "Add questions about department workload, CPD, behaviour support, or trust progression..."
                            : "Add impressions from open evening, commute time, pastoral feel, and admissions criteria..."
                        }
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: "9px 12px",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-strong)",
                          background: "var(--bg-surface)",
                          color: "var(--ink-primary)",
                          fontFamily: "inherit",
                          fontSize: 13.5,
                          resize: "vertical",
                        }}
                      />
                    </label>
                  </div>

                  {/* Persona Checklist */}
                  <div className="kpi-cell" style={{ padding: 14 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>
                      {persona === "teacher"
                        ? "Pre-Application Teacher Checklist"
                        : "Pre-Admission Parent Checklist"}
                    </div>
                    <div className="stack-md" style={{ gap: 9 }}>
                      {checklistItems.map((item) => (
                        <label
                          key={item.key}
                          className="checkbox-label"
                          style={{ fontSize: 13, color: "var(--ink-primary)" }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(entry.checks[item.key])}
                            onChange={(e) =>
                              updateShortlist(entry.urn, {
                                checks: { ...entry.checks, [item.key]: e.target.checked },
                              })
                            }
                          />
                          <span
                            style={{
                              textDecoration: entry.checks[item.key] ? "line-through" : "none",
                              color: entry.checks[item.key]
                                ? "var(--ink-muted)"
                                : "var(--ink-primary)",
                            }}
                          >
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
