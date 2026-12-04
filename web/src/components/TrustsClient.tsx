"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ENGLAND_BENCHMARKS } from "@/lib/scoring";
import type { TrustSummary } from "@/lib/types";

interface TrustsClientProps {
  trusts: TrustSummary[];
}

const PAGE_SIZE = 20;

export function TrustsClient({ trusts }: TrustsClientProps) {
  const [query, setQuery] = useState("");
  const [minSchools, setMinSchools] = useState<number>(1);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trusts.filter((t) => {
      if (t.schoolCount < minSchools) return false;
      if (q) {
        const hay = `${t.trustName} ${t.trustUid} ${t.regions.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trusts, query, minSchools]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Multi-Academy Trust (MAT) Intelligence</h1>
          <p className="hero-lead">
            Compare {trusts.length.toLocaleString()} England academy trusts across member secondary
            schools on Attainment 8, contextual peer value, attendance, teacher pay, PTR, and
            official vacancies.
          </p>
        </div>
        <Link href="/" className="btn btn-soft btn-sm">
          ← Back to Schools
        </Link>
      </section>

      <section className="panel" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", flex: 1 }}>
          <input
            type="search"
            className="input"
            style={{ minWidth: 260, flex: "1 1 280px" }}
            placeholder="Filter trusts by name, UID, or region (e.g. Harris, Ark, United Learning)…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          <div className="segmented" role="group" aria-label="Minimum trust size">
            {[
              { label: "All Trusts", min: 1 },
              { label: "Multi-School (2+)", min: 2 },
              { label: "Large MATs (5+)", min: 5 },
            ].map((opt) => (
              <button
                key={opt.min}
                type="button"
                className={`seg-btn ${minSchools === opt.min ? "active" : ""}`}
                onClick={() => {
                  setMinSchools(opt.min);
                  setPage(1);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mono" style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
          Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
          {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()} trusts
        </div>
      </section>

      <section className="stack-md">
        {visible.map((t) => {
          const hasFinance =
            t.avgSupplySpendPerPupil != null || t.totalRevenueReserveGbp != null;
          const reserveSign =
            t.totalRevenueReserveGbp != null && t.totalRevenueReserveGbp >= 0 ? "+" : "-";
          const highSupply =
            t.avgSupplySpendPerPupil != null && t.avgSupplySpendPerPupil > 200;
          const deficit =
            t.totalRevenueReserveGbp != null && t.totalRevenueReserveGbp < 0;

          return (
            <article key={t.trustUid} className="school-card">
              <div className="school-card-top">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="school-title-row">
                    <Link href={`/trust/${encodeURIComponent(t.trustUid)}`} className="school-name">
                      {t.trustName}
                    </Link>
                    <span className="pill pill-neutral mono">UID {t.trustUid}</span>
                    <span className="pill pill-navy">
                      {t.schoolCount} secondary {t.schoolCount === 1 ? "school" : "schools"}
                    </span>
                  </div>
                  <p className="school-subline">
                    {t.totalPupils.toLocaleString()} pupils · Regions: {t.regions.join(", ")}
                  </p>
                  <div className="badge-row">
                    {t.avgContextualDelta != null && (
                      <span
                        className={`pill ${
                          t.avgContextualDelta >= 2
                            ? "pill-success"
                            : t.avgContextualDelta <= -2
                              ? "pill-warning"
                              : "pill-neutral"
                        }`}
                      >
                        Avg {t.avgContextualDelta >= 0 ? "+" : ""}
                        {t.avgContextualDelta.toFixed(1)} vs similar peers
                      </span>
                    )}
                    {hasFinance && (
                      <span className={`pill ${highSupply || deficit ? "pill-danger" : "pill-success"}`}>
                        {highSupply || deficit ? "Staffing / Financial Watch" : "Healthy Trust Balance"}
                      </span>
                    )}
                    {t.totalLiveVacancies > 0 && (
                      <span className="pill pill-navy">
                        {t.totalLiveVacancies} published teaching{" "}
                        {t.totalLiveVacancies === 1 ? "vacancy" : "vacancies"}
                      </span>
                    )}
                  </div>
                </div>

                <Link href={`/trust/${encodeURIComponent(t.trustUid)}`} className="btn btn-soft btn-sm">
                  Trust Report Card →
                </Link>
              </div>

              <div className="kpi-strip">
                <div className="kpi-cell">
                  <div className="kpi-label">Avg Attainment 8</div>
                  <div className="kpi-val mono">
                    {t.avgAttainment8 != null ? t.avgAttainment8.toFixed(1) : "N/A"}
                  </div>
                  <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.attainment8}</div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Avg Attendance / Susp.</div>
                  <div className="kpi-val mono">
                    {t.avgAttendancePct != null ? `${t.avgAttendancePct}%` : "N/A"}
                  </div>
                  <div className="kpi-sub">
                    Suspensions: {t.avgSuspensionRate != null ? `${t.avgSuspensionRate}%` : "N/A"}
                  </div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Mean Salary / PTR</div>
                  <div className="kpi-val mono">
                    {t.avgTeacherSalary != null
                      ? `£${(t.avgTeacherSalary / 1000).toFixed(1)}k`
                      : "N/A"}
                  </div>
                  <div className="kpi-sub">
                    PTR: {t.avgPtr != null ? `${t.avgPtr} : 1` : "N/A"}
                  </div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Supply Spend / Reserves</div>
                  <div className={`kpi-val mono ${hasFinance ? (highSupply || deficit ? "warn" : "good") : ""}`}>
                    {t.avgSupplySpendPerPupil != null ? `£${t.avgSupplySpendPerPupil}/pupil` : "Pending FBIT"}
                  </div>
                  <div className="kpi-sub">
                    Reserves:{" "}
                    {t.totalRevenueReserveGbp != null
                      ? `${reserveSign}£${Math.abs(Math.round(t.totalRevenueReserveGbp / 1000))}k`
                      : "FBIT CFR/AAR"}
                  </div>
                </div>
              </div>
            </article>
          );
        })}

        {visible.length === 0 && (
          <div className="panel" style={{ textAlign: "center", padding: 32, color: "var(--ink-muted)" }}>
            No trusts matched &ldquo;{query}&rdquo;. Try clearing your search filter.
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Previous
          </button>
          <span className="mono" style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
