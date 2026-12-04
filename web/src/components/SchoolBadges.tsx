import type { OfstedSummary } from "@/lib/types";

export function InspectionBadge({ ofsted }: { ofsted: OfstedSummary | null }) {
  if (!ofsted) {
    return <span className="pill pill-neutral">Inspection Pending</span>;
  }
  if (ofsted.inspectorate === "ISI") {
    return (
      <span className="pill pill-navy">
        ISI Inspected · {ofsted.inspectionDate.slice(0, 7)}
      </span>
    );
  }
  if (ofsted.frameworkVersion === "report_card_2025") {
    const needsAttention =
      ofsted.reportCardAreas?.some(
        (a) =>
          (a.score !== undefined && a.score <= 2) ||
          a.level.toLowerCase().includes("attention") ||
          a.level.toLowerCase().includes("concern")
      ) ?? false;
    return (
      <span className={`pill ${needsAttention ? "pill-warning" : "pill-success"}`}>
        Ofsted Report Card · {ofsted.inspectionDate.slice(0, 7)}
      </span>
    );
  }
  const grade = ofsted.legacyOverallGrade ?? "Judged";
  const tone =
    grade === "Outstanding"
      ? "pill-success"
      : grade === "Good"
        ? "pill-navy"
        : grade === "Requires Improvement"
          ? "pill-warning"
          : "pill-danger";
  return (
    <span className={`pill ${tone}`}>
      Ofsted Legacy: {grade} ({ofsted.inspectionDate.slice(0, 4)})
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
