"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { OfficialUpdateCategory, OfficialUpdateEvent } from "@/lib/types";

const CATEGORY_STYLE: Record<
  OfficialUpdateCategory,
  { color: string; bg: string; border: string; label: string }
> = {
  inspection: {
    color: "#6b21a8",
    bg: "#f5f3ff",
    border: "#ddd6fe",
    label: "Inspection",
  },
  exams: {
    color: "#153b5e",
    bg: "#eef4fb",
    border: "#c7dbef",
    label: "Exams",
  },
  admissions: {
    color: "#9a4a06",
    bg: "#fff7ed",
    border: "#fed7aa",
    label: "Admissions",
  },
  attendance: {
    color: "#157355",
    bg: "#ecfdf5",
    border: "#bbf7d0",
    label: "Attendance",
  },
  workforce: {
    color: "#9e3b33",
    bg: "#fef2f2",
    border: "#fecaca",
    label: "Staffing",
  },
  parent_view: {
    color: "#0f766e",
    bg: "#f0fdfa",
    border: "#99f6e4",
    label: "Parent View",
  },
  register: {
    color: "#475569",
    bg: "#f8fafc",
    border: "#cbd5e1",
    label: "Official Register",
  },
};

interface OfficialUpdatesFeedProps {
  updates: OfficialUpdateEvent[];
  schoolName: string;
  urn: string;
  giasVerifiedAt: string;
}

export function OfficialUpdatesFeed({
  updates,
  schoolName,
  urn,
  giasVerifiedAt,
}: OfficialUpdatesFeedProps) {
  const [selectedCategory, setSelectedCategory] = useState<OfficialUpdateCategory | "all">("all");
  const [expanded, setExpanded] = useState(false);

  const presentCategories = useMemo(() => {
    const seen = new Set<OfficialUpdateCategory>();
    for (const u of updates) seen.add(u.category);
    return Array.from(seen);
  }, [updates]);

  const filtered = useMemo(
    () =>
      selectedCategory === "all"
        ? updates
        : updates.filter((u) => u.category === selectedCategory),
    [updates, selectedCategory]
  );

  if (updates.length === 0) return null;

  return (
    <section
      className="panel stack-md"
      aria-label={`Official updates timeline for ${schoolName}`}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          paddingBottom: 10,
          borderBottom: "1px solid var(--border-hairline)",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--ink-primary)" }}>
            Official Updates Feed
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--ink-muted)" }}>
            Automated timeline of verified UK Government &amp; Ofsted public releases for URN{" "}
            <span className="mono">{urn}</span> — zero external blogs or editorial commentary.
          </p>
        </div>
        <span className="pill pill-success" style={{ fontSize: 11.5 }}>
          Auto-synced from Official ETL
        </span>
      </div>

      {/* Category Filter Strip */}
      {presentCategories.length > 1 && (
        <div className="preset-strip" role="group" aria-label="Filter official updates">
          <button
            type="button"
            className={`preset-chip ${selectedCategory === "all" ? "active" : ""}`}
            onClick={() => {
              setSelectedCategory("all");
              setExpanded(false);
            }}
          >
            All ({updates.length})
          </button>
          {presentCategories.map((cat) => {
            const meta = CATEGORY_STYLE[cat];
            const count = updates.filter((u) => u.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                className={`preset-chip ${selectedCategory === cat ? "active" : ""}`}
                onClick={() => {
                  setSelectedCategory(cat);
                  setExpanded(false);
                }}
              >
                <span
                  className="slider-dot"
                  style={{ backgroundColor: meta.color, marginRight: 5 }}
                />
                {meta.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Structured Timeline — ALL items rendered in initial SSR HTML for full search indexing */}
      <ol className="updates-timeline">
        {filtered.map((ev, idx) => {
          const st = CATEGORY_STYLE[ev.category];
          const isCollapsedExtra = !expanded && idx >= 5;
          return (
            <li
              key={ev.id}
              className={`update-row ${isCollapsedExtra ? "update-row-collapsed" : ""}`}
            >
              <span
                className="update-dot"
                style={{ backgroundColor: st.color }}
                aria-hidden="true"
              />
              <div className="update-content">
                <div className="update-meta">
                  <time className="update-date mono" dateTime={ev.sortKey}>
                    {ev.dateLabel}
                  </time>
                  <span
                    className="update-cat-badge"
                    style={{
                      color: st.color,
                      backgroundColor: st.bg,
                      borderColor: st.border,
                    }}
                  >
                    {ev.categoryLabel}
                  </span>
                </div>
                <div className="update-title">{ev.title}</div>
                <div className="update-detail">{ev.detail}</div>
                {ev.sourceUrl && (
                  <div className="update-link-row">
                    <a
                      href={ev.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="update-source-link"
                    >
                      {ev.sourceLabel}
                    </a>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          paddingTop: 6,
          borderTop: "1px solid var(--border-hairline)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          {filtered.length > 5 && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded
                ? "Show fewer updates"
                : `Show all ${filtered.length} official updates`}
            </button>
          )}
          <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            Official GIAS register verified: <strong className="mono">{giasVerifiedAt}</strong>{" "}
            ·{" "}
            <a
              href={`https://get-information-schools.service.gov.uk/Establishments/Establishment/Details/${urn}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--brand-navy)", textDecoration: "underline", fontWeight: 600 }}
            >
              URN {urn} on GIAS ↗
            </a>
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
          <Link
            href="/updates"
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--brand-navy)",
              textDecoration: "underline",
            }}
          >
            Latest England School Releases →
          </Link>
          <Link
            href="/methodology"
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--ink-secondary)",
              textDecoration: "underline",
            }}
          >
            Data Freshness &amp; Audit Log
          </Link>
        </div>
      </div>
    </section>
  );
}
