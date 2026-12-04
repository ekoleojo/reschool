import type { Metadata } from "next";
import Link from "next/link";
import { getAllTrusts } from "@/lib/queries";
import { ENGLAND_BENCHMARKS } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Multi-Academy Trusts (MAT) Intelligence Directory",
  description:
    "Compare England Multi-Academy Trusts across member secondary schools on Attainment 8, contextual value, attendance, teacher pay, supply spend, and financial reserves.",
};

export default function TrustsDirectoryPage() {
  const trusts = getAllTrusts();

  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Multi-Academy Trust (MAT) Intelligence</h1>
          <p className="hero-lead">
            Evaluate trust-wide academic outcomes, behaviour climate, teacher pay, supply-spend
            stability, and combined financial reserves before applying to teach or choosing a school.
          </p>
        </div>
        <Link href="/" className="btn btn-soft btn-sm">
          ← Back to Schools
        </Link>
      </section>

      <section className="stack-md">
        {trusts.map((t) => {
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
                    <Link href={`/trust/${t.trustUid}`} className="school-name">
                      {t.trustName}
                    </Link>
                    <span className="pill pill-neutral mono">{t.trustUid}</span>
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
                    <span className={`pill ${highSupply || deficit ? "pill-danger" : "pill-success"}`}>
                      {highSupply || deficit ? "Staffing / Financial Watch" : "Healthy Trust Balance"}
                    </span>
                    {t.totalLiveVacancies > 0 && (
                      <span className="pill pill-navy">
                        {t.totalLiveVacancies} live teaching{" "}
                        {t.totalLiveVacancies === 1 ? "vacancy" : "vacancies"}
                      </span>
                    )}
                  </div>
                </div>

                <Link href={`/trust/${t.trustUid}`} className="btn btn-soft btn-sm">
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
                  <div className={`kpi-val mono ${highSupply || deficit ? "warn" : "good"}`}>
                    {t.avgSupplySpendPerPupil != null ? `£${t.avgSupplySpendPerPupil}/pupil` : "N/A"}
                  </div>
                  <div className="kpi-sub">
                    Reserves:{" "}
                    {t.totalRevenueReserveGbp != null
                      ? `${reserveSign}£${Math.abs(Math.round(t.totalRevenueReserveGbp / 1000))}k`
                      : "N/A"}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
