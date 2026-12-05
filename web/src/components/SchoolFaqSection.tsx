import { ENGLAND_BENCHMARKS } from "@/lib/scoring";
import type { SchoolProfile } from "@/lib/types";

interface QaItem {
  question: string;
  answer: string;
}

export function buildSchoolFaqs(school: SchoolProfile): QaItem[] {
  const items: QaItem[] = [];

  // 1. Inspection outcome
  if (school.ofsted) {
    const o = school.ofsted;
    if (o.frameworkVersion === "report_card_2025") {
      const sg =
        o.safeguardingMet === true
          ? "Safeguarding standards were met."
          : o.safeguardingMet === false
            ? "Safeguarding standards were recorded as not met."
            : "";
      items.push({
        question: `What is ${school.name}'s latest Ofsted Report Card outcome?`,
        answer: `${school.name} (URN ${school.urn}) was inspected under Ofsted's post-November 2025 multi-area Report Card framework${
          o.inspectionDate ? ` on ${o.inspectionDate}` : ""
        }. Single-word headline grades no longer apply; each inspection area is graded individually. ${sg}`.trim(),
      });
    } else if (o.frameworkVersion === "legacy_eif" && o.legacyOverallGrade) {
      items.push({
        question: `What is ${school.name}'s latest Ofsted rating?`,
        answer: `${school.name} (URN ${school.urn}) received an Ofsted overall effectiveness judgement of ${o.legacyOverallGrade}${
          o.inspectionDate ? ` following its inspection on ${o.inspectionDate}` : ""
        } under the legacy Education Inspection Framework.`,
      });
    } else if (o.frameworkVersion === "isi_2023") {
      items.push({
        question: `Who inspects ${school.name}?`,
        answer: `As an independent school, ${school.name} (URN ${school.urn}) is inspected by the Independent Schools Inspectorate (ISI) against the statutory Independent School Standards rather than Ofsted.`,
      });
    }
  }

  // 2. GCSE & A-Level performance
  if (school.ks4 && !school.ks4.igcseCaveat && school.ks4.attainment8 != null) {
    const a8 = school.ks4.attainment8.toFixed(1);
    const em5 =
      school.ks4.engMaths5Plus != null
        ? `, with ${school.ks4.engMaths5Plus}% of pupils achieving Grade 5 or above in English & Maths`
        : "";
    const delta =
      school.scores.contextualDeltaA8 != null
        ? ` That puts the school ${school.scores.contextualDeltaA8 >= 0 ? "+" : ""}${school.scores.contextualDeltaA8.toFixed(
            1
          )} Attainment 8 points compared with statistically similar peers.`
        : "";
    const ks5Part =
      school.ks5?.alevelAvgGrade
        ? ` At Sixth Form (${school.ks5.academicYear}), the average A-Level grade was ${school.ks5.alevelAvgGrade} (APS ${school.ks5.alevelAps}).`
        : "";
    items.push({
      question: `What were ${school.name}'s ${school.ks4.academicYear} GCSE results?`,
      answer: `In ${school.ks4.academicYear} (${school.ks4.releaseStage}), ${school.name} recorded an Attainment 8 score of ${a8} (England state average: ${ENGLAND_BENCHMARKS.attainment8})${em5}.${delta}${ks5Part}`,
    });
  } else if (school.ks5?.alevelAvgGrade) {
    items.push({
      question: `What were ${school.name}'s latest A-Level results?`,
      answer: `In DfE's ${school.ks5.academicYear} 16–18 performance release, ${school.name} achieved an average A-Level grade of ${school.ks5.alevelAvgGrade} (average point score ${school.ks5.alevelAps}${
        school.ks5.cohortSize ? ` across ${school.ks5.cohortSize} students` : ""
      }).${
        school.ks4?.igcseCaveat
          ? " Note: many independent schools enter International GCSEs (IGCSEs), which DfE excludes from Attainment 8."
          : ""
      }`,
    });
  }

  // 3. Chances of getting in / admissions
  if (school.admissions && school.admissions.firstPrefOfferPct != null) {
    const a = school.admissions;
    const places =
      a.pan != null
        ? `${a.pan.toLocaleString()} planned places (PAN)`
        : a.offersMade != null
          ? `${a.offersMade.toLocaleString()} offers made`
          : "available Year 7 places";
    const ratio =
      a.oversubscriptionRatio != null
        ? ` (an oversubscription ratio of ${a.oversubscriptionRatio}×)`
        : "";
    items.push({
      question: `How hard is it to get into ${school.name} for Year 7?`,
      answer: `For ${a.entryYear} Year 7 entry, ${school.name} received ${
        a.firstPrefApps != null ? `${a.firstPrefApps.toLocaleString()} first-preference` : "local authority"
      } applications for ${places}${ratio}. ${a.firstPrefOfferPct}% of first-preference applicants were offered a place (England state average: ${ENGLAND_BENCHMARKS.firstPrefOfferPct}%).`,
    });
  } else if (school.sector === "independent") {
    items.push({
      question: `How do admissions work at ${school.name}?`,
      answer: `${school.name} is an independent ${school.gender.toLowerCase()} school (ages ${school.ageLow}–${school.ageHigh}) in ${school.laName} and manages admissions directly outside the Local Authority Common Application Form, typically via entrance assessments, interviews, and bursary/scholarship applications.`,
    });
  }

  // 4. Staffing, class sizes, or leadership
  if (school.workforce && school.workforce.pupilTeacherRatio != null) {
    const w = school.workforce;
    const ptr = w.pupilTeacherRatio!;
    const sal =
      w.meanTeacherSalary != null
        ? ` The mean classroom teacher salary is £${Math.round(w.meanTeacherSalary).toLocaleString()}.`
        : "";
    const vac =
      w.liveVacanciesCount > 0
        ? ` ${w.liveVacanciesCount} published teaching ${
            w.liveVacanciesCount === 1 ? "vacancy is" : "vacancies are"
          } currently recorded in the latest DfE workforce release.`
        : "";
    items.push({
      question: `What is the pupil-to-teacher ratio and staffing profile at ${school.name}?`,
      answer: `According to the DfE School Workforce Census, ${school.name} has a pupil-to-teacher ratio of ${ptr.toFixed(
        1
      )} : 1 (England secondary average: ${ENGLAND_BENCHMARKS.pupilTeacherRatio} : 1)${
        w.qtsPct != null ? ` with ${w.qtsPct}% Qualified Teacher Status (QTS)` : ""
      }.${sal}${vac}`,
    });
  } else if (school.headteacher || school.roll) {
    items.push({
      question: `Who is the headteacher and how large is ${school.name}?`,
      answer: `${school.name} is a ${school.schoolType.toLowerCase()} in ${school.laName} (${school.postcode}) serving ages ${school.ageLow}–${school.ageHigh}${
        school.roll ? ` with ${school.roll.toLocaleString()} pupils on roll` : ""
      }${school.headteacher ? `, led by ${school.headteacher}` : ""}.`,
    });
  }

  return items.slice(0, 4);
}

export function SchoolFaqSection({ school }: { school: SchoolProfile }) {
  const faqs = buildSchoolFaqs(school);
  if (faqs.length === 0) return null;

  return (
    <section
      className="panel stack-md"
      aria-label={`Key questions and official facts about ${school.name}`}
    >
      <h2 className="section-heading">
        <span>Key Questions About {school.name}</span>
        <span style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 500 }}>
          Auto-generated from DfE &amp; Ofsted records
        </span>
      </h2>
      <div className="faq-grid">
        {faqs.map((item) => (
          <article key={item.question} className="faq-card">
            <h3 className="faq-question">{item.question}</h3>
            <p className="faq-answer">{item.answer}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
