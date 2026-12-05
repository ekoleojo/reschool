"use client";

import { ENGLAND_BENCHMARKS } from "@/lib/scoring";
import type { SchoolProfile } from "@/lib/types";

const PILLAR_VISUALS = [
  {
    key: "p1" as const,
    label: "Academic",
    sub: "GCSE & P8",
    color: "#153b5e",
    soft: "#eaf1f8",
  },
  {
    key: "p2" as const,
    label: "6th Form",
    sub: "A-Level & Dest.",
    color: "#4f46e5",
    soft: "#eef0ff",
  },
  {
    key: "p3" as const,
    label: "Climate",
    sub: "Attend. & Behav.",
    color: "#157355",
    soft: "#e6f4ee",
  },
  {
    key: "p4" as const,
    label: "Inclusion",
    sub: "Equity & SEND",
    color: "#0d9488",
    soft: "#e6f6f4",
  },
  {
    key: "p5" as const,
    label: "Parents",
    sub: "Parent View",
    color: "#d97706",
    soft: "#fef5e7",
  },
  {
    key: "p6" as const,
    label: "Workforce",
    sub: "Pay, PTR & Staff",
    color: "#e11d48",
    soft: "#fdebf0",
  },
];

export function PillarScoreBubbles({ school }: { school: SchoolProfile }) {
  const r = 28;
  const circ = 2 * Math.PI * r;

  return (
    <section className="panel stack-md" aria-label="Six-pillar England percentile scorecard">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <h2 className="section-heading" style={{ margin: 0 }}>
          6-Pillar Visual Scorecard (England Percentiles)
        </h2>
        <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
          0–100 empirical percentile across England secondary schools
        </span>
      </div>

      <div className="pillar-bubble-grid">
        {PILLAR_VISUALS.map((p) => {
          const val = school.scores[p.key];
          const pct = val != null ? Math.max(0, Math.min(100, val)) : 0;
          const dashOffset = circ - (pct / 100) * circ;

          return (
            <div
              key={p.key}
              className="pillar-bubble-card"
              style={{
                background: val != null ? p.soft : "var(--bg-subtle)",
                borderColor: val != null ? `${p.color}33` : "var(--border-hairline)",
              }}
            >
              <svg width="70" height="70" viewBox="0 0 70 70" aria-hidden="true">
                <circle
                  cx="35"
                  cy="35"
                  r={r}
                  fill="#ffffff"
                  stroke="rgba(20, 27, 36, 0.08)"
                  strokeWidth="6"
                />
                {val != null && (
                  <circle
                    cx="35"
                    cy="35"
                    r={r}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 35 35)"
                  />
                )}
                <text
                  x="35"
                  y="39"
                  textAnchor="middle"
                  fill={val != null ? p.color : "#6c7787"}
                  fontSize="15"
                  fontWeight="800"
                  className="mono"
                >
                  {val != null ? Math.round(val) : "—"}
                </text>
              </svg>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: "var(--ink-primary)" }}>
                  {p.label}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{p.sub}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface BenchmarkRow {
  label: string;
  schoolVal: number;
  engVal: number;
  max: number;
  unit: string;
  higherIsBetter: boolean;
  decimals: number;
  color: string;
}

export function SchoolBenchmarkBars({ school }: { school: SchoolProfile }) {
  const rows: BenchmarkRow[] = [];

  if (school.ks4?.attainment8 != null && !school.ks4.igcseCaveat) {
    rows.push({
      label: "GCSE Attainment 8",
      schoolVal: school.ks4.attainment8,
      engVal: ENGLAND_BENCHMARKS.attainment8,
      max: 90,
      unit: "",
      higherIsBetter: true,
      decimals: 1,
      color: "#153b5e",
    });
  }
  if (school.ks4?.engMaths5Plus != null && !school.ks4.igcseCaveat) {
    rows.push({
      label: "English & Maths Grade 5+",
      schoolVal: school.ks4.engMaths5Plus,
      engVal: ENGLAND_BENCHMARKS.engMaths5Plus,
      max: 100,
      unit: "%",
      higherIsBetter: true,
      decimals: 1,
      color: "#2563eb",
    });
  }
  if (school.ks5?.alevelAps != null) {
    rows.push({
      label: "A-Level Avg Point Score",
      schoolVal: school.ks5.alevelAps,
      engVal: ENGLAND_BENCHMARKS.alevelAps,
      max: 60,
      unit: "",
      higherIsBetter: true,
      decimals: 1,
      color: "#4f46e5",
    });
  }
  if (school.attendance?.overallAttendancePct != null) {
    rows.push({
      label: "Overall Pupil Attendance",
      schoolVal: school.attendance.overallAttendancePct,
      engVal: ENGLAND_BENCHMARKS.overallAttendancePct,
      max: 100,
      unit: "%",
      higherIsBetter: true,
      decimals: 1,
      color: "#157355",
    });
  }
  if (school.attendance?.persistentAbsencePct != null) {
    rows.push({
      label: "Persistent Absence (Lower is better)",
      schoolVal: school.attendance.persistentAbsencePct,
      engVal: ENGLAND_BENCHMARKS.persistentAbsencePct,
      max: 45,
      unit: "%",
      higherIsBetter: false,
      decimals: 1,
      color: "#0d9488",
    });
  }
  if (school.parentView?.recommendPct != null) {
    rows.push({
      label: "Parents Recommending School",
      schoolVal: school.parentView.recommendPct,
      engVal: 82,
      max: 100,
      unit: "%",
      higherIsBetter: true,
      decimals: 0,
      color: "#d97706",
    });
  }
  if (school.workforce?.pupilTeacherRatio != null) {
    rows.push({
      label: "Pupil : Teacher Ratio (Lower is better)",
      schoolVal: school.workforce.pupilTeacherRatio,
      engVal: ENGLAND_BENCHMARKS.pupilTeacherRatio,
      max: 24,
      unit: " : 1",
      higherIsBetter: false,
      decimals: 1,
      color: "#e11d48",
    });
  }

  if (rows.length === 0) return null;

  return (
    <section className="panel stack-md" aria-label="School versus England average bar chart">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <h2 className="section-heading" style={{ margin: 0 }}>
          School vs. England National Benchmark
        </h2>
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: "var(--ink-secondary)" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: "#157355",
                display: "inline-block",
              }}
            />
            Above benchmark
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: "#d97706",
                display: "inline-block",
              }}
            />
            Below benchmark
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: "#94a3b8",
                display: "inline-block",
              }}
            />
            England avg
          </span>
        </div>
      </div>

      <div className="benchmark-grid">
        {rows.map((row) => {
          const diff = row.schoolVal - row.engVal;
          const isBetter = row.higherIsBetter ? diff >= 0 : diff <= 0;
          const barColor = isBetter ? row.color : "#d97706";
          const schoolPct = Math.max(4, Math.min(100, (row.schoolVal / row.max) * 100));
          const engPct = Math.max(4, Math.min(100, (row.engVal / row.max) * 100));
          const diffText = `${diff >= 0 ? "+" : ""}${diff.toFixed(row.decimals)}${row.unit === " : 1" ? "" : row.unit}`;

          return (
            <div key={row.label} className="benchmark-item">
              <div className="benchmark-head">
                <span style={{ fontWeight: 600, fontSize: 13 }}>{row.label}</span>
                <span
                  className={`pill mono ${isBetter ? "pill-success" : "pill-warning"}`}
                  style={{ padding: "1px 8px", fontSize: 11 }}
                >
                  {diffText} vs Eng
                </span>
              </div>

              <div className="benchmark-bars">
                <div className="benchmark-bar-row">
                  <span className="benchmark-bar-lbl">School</span>
                  <div className="benchmark-track">
                    <div
                      className="benchmark-fill"
                      style={{ width: `${schoolPct}%`, backgroundColor: barColor }}
                    />
                  </div>
                  <span className="benchmark-bar-num mono" style={{ color: barColor }}>
                    {row.schoolVal.toFixed(row.decimals)}
                    {row.unit}
                  </span>
                </div>
                <div className="benchmark-bar-row">
                  <span className="benchmark-bar-lbl">England</span>
                  <div className="benchmark-track">
                    <div
                      className="benchmark-fill"
                      style={{ width: `${engPct}%`, backgroundColor: "#94a3b8" }}
                    />
                  </div>
                  <span className="benchmark-bar-num mono" style={{ color: "var(--ink-muted)" }}>
                    {row.engVal.toFixed(row.decimals)}
                    {row.unit}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function IntakeCompositionBubbles({ school }: { school: SchoolProfile }) {
  const d = school.demographics;
  if (!d) return null;

  const bubbles = [
    {
      label: "Free School Meals",
      short: "FSM6",
      val: d.fsm6Pct,
      eng: ENGLAND_BENCHMARKS.fsm6Pct,
      color: "#153b5e",
      soft: "#eaf1f8",
    },
    {
      label: "English Add. Lang.",
      short: "EAL",
      val: d.ealPct,
      eng: 18.6,
      color: "#0d9488",
      soft: "#e6f6f4",
    },
    {
      label: "SEN Support",
      short: "SEN",
      val: d.senSupportPct,
      eng: 13.6,
      color: "#7c3aed",
      soft: "#f3eefe",
    },
    {
      label: "EHC Plans",
      short: "EHCP",
      val: d.ehcpPct,
      eng: 2.8,
      color: "#d97706",
      soft: "#fef5e7",
    },
  ];

  const schoolA8 = school.ks4?.attainment8;
  const peerA8 = school.scores.similarPeerMedianA8;

  return (
    <div className="stack-md" style={{ marginBottom: 12 }}>
      <div className="intake-bubble-row">
        {bubbles.map((b) => {
          const v = b.val;
          // Scale bubble diameter visually between 64px and 92px
          const size = v != null ? Math.round(64 + Math.min(28, (v / 50) * 28)) : 64;
          return (
            <div key={b.short} className="intake-bubble-item">
              <div
                className="intake-bubble-circle mono"
                style={{
                  width: size,
                  height: size,
                  background: b.soft,
                  borderColor: `${b.color}55`,
                  color: b.color,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 800 }}>
                  {v != null ? `${v.toFixed(1)}%` : "N/A"}
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.85 }}>{b.short}</span>
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-secondary)" }}>
                {b.label}
              </div>
              <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>Eng ~{b.eng}%</div>
            </div>
          );
        })}
      </div>

      {schoolA8 != null && peerA8 != null && !school.ks4?.igcseCaveat && (
        <div
          className="kpi-cell"
          style={{
            padding: "10px 12px",
            background: "linear-gradient(135deg, #f8fafc, #eef7f4)",
            border: "1px solid #cce7dc",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            <span>Contextual Peer Comparison (Attainment 8)</span>
            <span className="mono" style={{ color: schoolA8 >= peerA8 ? "#157355" : "#a65f0e" }}>
              {schoolA8 >= peerA8 ? "+" : ""}
              {(schoolA8 - peerA8).toFixed(1)} pts
            </span>
          </div>
          <div className="benchmark-bars">
            <div className="benchmark-bar-row">
              <span className="benchmark-bar-lbl">School</span>
              <div className="benchmark-track">
                <div
                  className="benchmark-fill"
                  style={{
                    width: `${Math.min(100, (schoolA8 / 90) * 100)}%`,
                    backgroundColor: schoolA8 >= peerA8 ? "#157355" : "#d97706",
                  }}
                />
              </div>
              <span className="benchmark-bar-num mono">{schoolA8.toFixed(1)}</span>
            </div>
            <div className="benchmark-bar-row">
              <span className="benchmark-bar-lbl">20 Peers</span>
              <div className="benchmark-track">
                <div
                  className="benchmark-fill"
                  style={{
                    width: `${Math.min(100, (peerA8 / 90) * 100)}%`,
                    backgroundColor: "#64748b",
                  }}
                />
              </div>
              <span className="benchmark-bar-num mono">{peerA8.toFixed(1)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
