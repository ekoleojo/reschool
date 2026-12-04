import type { OfstedSummary } from "@/lib/types";

function formatInspDateShort(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  // DD/MM/YYYY -> MM/YYYY
  const uk = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (uk) return `${uk[2]}/${uk[3]}`;
  // YYYY-MM-DD -> YYYY-MM
  const iso = s.match(/^(\d{4})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  return s;
}

function formatInspYear(raw: string): string {
  const s = (raw || "").trim();
  const y = s.match(/(\d{4})/);
  return y ? y[1] : s;
}

export function InspectionBadge({ ofsted }: { ofsted: OfstedSummary | null }) {
  if (!ofsted) {
    return <span className="pill pill-neutral">Inspection Pending</span>;
  }
  if (ofsted.inspectorate === "ISI") {
    return (
      <span className="pill pill-navy">
        ISI Inspected{ofsted.inspectionDate ? ` · ${ofsted.inspectionDate}` : ""}
      </span>
    );
  }
  if (ofsted.frameworkVersion === "report_card_2025") {
    const urgent =
      ofsted.reportCardAreas?.some((a) =>
        a.level.toLowerCase().includes("urgent")
      ) ?? false;
    const needsAttention =
      ofsted.reportCardAreas?.some(
        (a) =>
          (a.score !== undefined && a.score <= 2) ||
          a.level.toLowerCase().includes("attention") ||
          a.level.toLowerCase().includes("concern")
      ) ?? false;
    const tone = urgent ? "pill-danger" : needsAttention ? "pill-warning" : "pill-success";
    const dt = formatInspDateShort(ofsted.inspectionDate);
    return (
      <span className={`pill ${tone}`}>
        Ofsted Report Card{dt ? ` · ${dt}` : ""}
      </span>
    );
  }
  const grade = ofsted.legacyOverallGrade ?? "Not judged";
  const tone =
    grade === "Outstanding"
      ? "pill-success"
      : grade === "Good"
        ? "pill-navy"
        : grade === "Requires Improvement"
          ? "pill-warning"
          : grade === "Inadequate"
            ? "pill-danger"
            : "pill-neutral";
  const yr = formatInspYear(ofsted.inspectionDate);
  return (
    <span className={`pill ${tone}`}>
      Ofsted Legacy: {grade}{yr ? ` (${yr})` : ""}
    </span>
  );
}

export function ContextualDeltaBadge({ delta }: { delta: number | null }) {
  if (delta === null || delta === undefined) {
    return <span className="pill pill-neutral">No state peer match</span>;
  }
  const sign = delta >= 0 ? "+" : "";
  if (delta >= 2.0) {
    return <span className="pill pill-success">{sign}{delta.toFixed(1)} vs similar peers</span>;
  }
  if (delta <= -2.0) {
    return <span className="pill pill-warning">{delta.toFixed(1)} vs similar peers</span>;
  }
  return <span className="pill pill-neutral">{sign}{delta.toFixed(1)} vs similar peers</span>;
}
