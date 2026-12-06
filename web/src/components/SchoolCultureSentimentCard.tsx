"use client";

import { useState } from "react";
import { analyzeSchoolCulture, type CultureBarMetric } from "@/lib/sentiment";
import type { SchoolSummary } from "@/lib/types";
import { useAppContext } from "./CompareContext";

function CultureBar({ metric }: { metric: CultureBarMetric }) {
  const pct = Math.min(100, Math.max(0, (metric.value / metric.maxVal) * 100));
  const avgPct = Math.min(100, Math.max(0, (metric.benchmark / metric.maxVal) * 100));

  return (
    <div className="culture-bar-item">
      <div className="culture-bar-head">
        <span className="culture-bar-label">{metric.label}</span>
        <span className="culture-bar-nums">
          <strong className="mono">
            {metric.value}
            {metric.unit}
          </strong>
          <span
            className={`culture-bar-delta ${metric.isFavourable ? "good" : "warn"}`}
          >
            {metric.deltaLabel}
          </span>
        </span>
      </div>
      <div className="culture-bar-track">
        <div
          className={`culture-bar-fill ${metric.isFavourable ? "good" : "warn"}`}
          style={{ width: `${pct}%` }}
        />
        <span
          className="culture-bench-tick"
          style={{ left: `${avgPct}%` }}
          title={`England secondary average: ${metric.benchmark}${metric.unit}`}
        />
      </div>
    </div>
  );
}

export function SchoolCultureSentimentCard({ school }: { school: SchoolSummary }) {
  const { persona } = useAppContext();
  const [manualTab, setManualTab] = useState<"parent" | "teacher" | null>(null);
  const activeTab: "parent" | "teacher" =
    manualTab ?? (persona === "teacher" ? "teacher" : "parent");

  const analysis = analyzeSchoolCulture(school);

  return (
    <section
      className="panel culture-card"
      aria-label="Official school culture and sentiment"
    >
      {/* Header Band */}
      <div className="culture-card-head">
        <div className="culture-head-left">
          <div className="culture-title-row">
            <h2 className="culture-title">School Culture &amp; Official Sentiment</h2>
            <span className={`culture-verdict culture-verdict-${analysis.verdict.tier}`}>
              {analysis.verdict.label}
            </span>
          </div>
          <p className="culture-subtitle">
            Verified Ofsted Parent View survey, inspection wellbeing judgements &amp; staff
            climate—kept strictly separate from raw exam league tables.
          </p>
        </div>

        <div className="culture-head-right">
          <span
            className={`culture-confidence mono culture-confidence-${analysis.confidence.tier}`}
          >
            {analysis.confidence.label}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="culture-card-body">
        {/* Role Tabs + Ofsted/ISI Culture Tags */}
        <div className="culture-toolbar">
          <div
            className="segmented segmented-compact"
            role="group"
            aria-label="Sentiment perspective"
          >
            <button
              type="button"
              onClick={() => setManualTab("parent")}
              className={`seg-btn ${activeTab === "parent" ? "active" : ""}`}
            >
              Parent &amp; Pupil Sentiment
            </button>
            <button
              type="button"
              onClick={() => setManualTab("teacher")}
              className={`seg-btn ${activeTab === "teacher" ? "active" : ""}`}
            >
              Teacher &amp; Staff Climate
            </button>
          </div>

          {analysis.ofstedCultureTags.length > 0 && (
            <div className="culture-ofsted-tags">
              {analysis.ofstedCultureTags.slice(0, 3).map((tag) => (
                <span key={tag.label} className="culture-ofsted-tag">
                  <span>{tag.label}:</span>{" "}
                  <strong className={`tone-${tag.tone}`}>{tag.level}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Aspect Benchmark Bars */}
        {activeTab === "parent" ? (
          analysis.hasParentSurvey ? (
            <div className="culture-bars-wrap">
              <div className="culture-bars-grid">
                {analysis.parentMetrics.map((m) => (
                  <CultureBar key={m.key} metric={m} />
                ))}
              </div>
              <div className="culture-bars-caption">
                Vertical tick marks the England secondary average (3,359 surveyed schools) · Source:{" "}
                <strong>
                  Ofsted Parent View{analysis.snapshotLabel ? ` (${analysis.snapshotLabel})` : ""}
                </strong>{" "}
                · {analysis.confidence.responses.toLocaleString()} verified parent responses.
              </div>
            </div>
          ) : (
            <div className="culture-empty-note">
              <strong>
                {school.sector === "independent"
                  ? "Ofsted Parent View is a state-funded school survey."
                  : "Ofsted Parent View survey has fewer than 10 published responses for this school."}
              </strong>{" "}
              {school.sector === "independent"
                ? "Independent schools are inspected by the Independent Schools Inspectorate (ISI) and do not submit state Parent View returns. Rather than scraping unverified reviews, ReSchool displays official ISI status and direct external links below."
                : "To avoid misleading small-sample scores, ReSchool withholds parent sentiment bars below 10 responses. You can inspect official behaviour, Ofsted, and staff climate metrics—or open Ofsted Parent View directly below."}
            </div>
          )
        ) : analysis.hasStaffClimate ? (
          <div className="culture-bars-wrap">
            <div className="culture-bars-grid">
              {analysis.staffMetrics.map((m) => (
                <CultureBar key={m.key} metric={m} />
              ))}
            </div>
            <div className="culture-bars-caption">
              Vertical tick marks the England secondary average ·{" "}
              {school.workforce?.meanTeacherSalary != null ? (
                <>
                  Mean teacher salary:{" "}
                  <strong className="mono">
                    £{(school.workforce.meanTeacherSalary / 1000).toFixed(1)}k
                  </strong>{" "}
                  ·{" "}
                </>
              ) : null}
              Live DfE Teaching Vacancies:{" "}
              <strong className="mono">{school.workforce?.liveVacanciesCount ?? 0}</strong>.
            </div>
          </div>
        ) : (
          <div className="culture-empty-note">
            <strong>
              DfE School Workforce &amp; Attendance returns apply to state-funded schools only.
            </strong>{" "}
            Independent schools do not publish statutory teacher pay, sickness, or turnover
            datasets to the Department for Education.
          </div>
        )}

        {/* Deterministic Official Strengths & Watch Areas */}
        {(analysis.strengths.length > 0 || analysis.watchAreas.length > 0) && (
          <div className="culture-themes-grid">
            <div className="culture-theme-box culture-theme-strengths">
              <div className="culture-theme-title culture-theme-title-good">
                ✓ Official Strengths Highlighted
              </div>
              {analysis.strengths.length > 0 ? (
                <ul className="culture-theme-list">
                  {analysis.strengths.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="culture-theme-empty">
                  Core statutory metrics sit near England secondary averages.
                </p>
              )}
            </div>

            <div className="culture-theme-box culture-theme-watch">
              <div className="culture-theme-title culture-theme-title-warn">
                ! Official Watch Areas
              </div>
              {analysis.watchAreas.length > 0 ? (
                <ul className="culture-theme-list">
                  {analysis.watchAreas.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="culture-theme-empty">
                  No adverse official culture or staffing flags recorded in available statutory
                  datasets.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Safe Outbound Community Links (Zero Scraping / Zero Liability) */}
        <div className="culture-links-bar no-print">
          <div className="culture-links-group">
            <span className="culture-links-label">Explore full sources:</span>
            {school.sector === "state" && (
              <a
                href={analysis.externalLinks.parentViewUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
              >
                Ofsted Parent View ↗
              </a>
            )}
            <a
              href={analysis.externalLinks.inspectionUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm"
            >
              {school.sector === "independent"
                ? "ISI Inspection Reports ↗"
                : "Official Ofsted Report ↗"}
            </a>
            <a
              href={analysis.externalLinks.googleReviewsUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm"
            >
              Search Google Reviews ↗
            </a>
          </div>
          <span className="culture-legal-note">
            OGL v3.0 official data only · External links open third-party sites not controlled by
            ReSchool
          </span>
        </div>
      </div>
    </section>
  );
}
