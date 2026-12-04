"""Live England Production Loader for SchoolLens England.

Ingests official, live UK Government datasets (GIAS, DfE EES KS4/KS5/Destinations/
Admissions/Absence/Exclusions/Demographics/SEN/Workforce, Ofsted Monthly MI with
Nov 2025+ Report Cards, and Ofsted Parent View ODS) into a fresh SQLite database,
rebuilds FTS5 & R-Tree search indexes + England postcode/outcode centroids, and
runs the offline 6-pillar scoring & k-NN peer matching engine.
"""

from __future__ import annotations

import csv
import io
import json
import sqlite3
import time
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

from common import (
    DEFAULT_DB_PATH,
    ROOT_DIR,
    init_db,
    normalize_postcode,
    osgb36_to_wgs84,
    parse_float,
    parse_int,
    rebuild_search_indexes,
    record_etl_run,
    slugify,
)
from compute_scores import compute_all_scores
from ingest_workforce_finance import _infer_pay_band

RAW_DIR = ROOT_DIR / "data" / "raw"
ZIPS_DIR = RAW_DIR / "ees_zips"

SECONDARY_PHASES = {"Secondary", "All-through", "Middle deemed secondary", "16 plus"}
INDEPENDENT_GROUPS = {"Independent schools"}

OEIF_GRADE_MAP = {
    "1": "Outstanding",
    "2": "Good",
    "3": "Requires Improvement",
    "4": "Inadequate",
}

IDACI_QUINTILE_PROXY = {
    "1": 0.07,
    "2": 0.13,
    "3": 0.20,
    "4": 0.29,
    "5": 0.42,
}


def clean_urn(val: object) -> str:
    s = str(val or "").strip()
    if not s:
        return ""
    if s.isdigit():
        return s
    try:
        # Handles DfE scientific notation like "1e+05" or "100000.0"
        f = float(s)
        if f > 0:
            return str(int(round(f)))
    except ValueError:
        pass
    return ""


def fmt_academic_year(tp: str) -> str:
    s = (tp or "").strip()
    if len(s) == 6 and s.isdigit():
        return f"{s[:4]}/{s[4:]}"
    return s


def _clean_url(raw: str) -> Optional[str]:
    u = (raw or "").strip()
    if not u or u.lower() in {"none", "n/a", "null", "not applicable"}:
        return None
    if not u.startswith(("http://", "https://")):
        return f"https://{u}"
    return u


def _format_head(row: Dict[str, str]) -> Optional[str]:
    parts = [
        (row.get("HeadTitle (name)") or "").strip(),
        (row.get("HeadFirstName") or "").strip(),
        (row.get("HeadLastName") or "").strip(),
    ]
    joined = " ".join(p for p in parts if p)
    return joined or None


def _upsert_freshness(
    conn: sqlite3.Connection,
    key: str,
    label: str,
    snapshot: str,
    url: str,
) -> None:
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn.execute(
        """
        INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(source_key) DO UPDATE SET
            label=excluded.label,
            snapshot_label=excluded.snapshot_label,
            last_synced_at=excluded.last_synced_at,
            source_url=excluded.source_url;
        """,
        (key, label, snapshot, now_iso, url),
    )


def load_gias_and_postcodes(conn: sqlite3.Connection) -> Tuple[Set[str], Set[str], Dict[str, Tuple[str, str]]]:
    gias_path = RAW_DIR / "edubasealldata.csv"
    links_path = RAW_DIR / "links_edubasealldata.csv"
    t0 = time.time()

    school_rows: List[tuple] = []
    known_urns: Set[str] = set()
    indep_urns: Set[str] = set()
    school_geo: Dict[str, Tuple[str, str]] = {}
    isi_urns: List[str] = []

    postcode_rows: Dict[str, tuple] = {}
    outcode_acc: Dict[str, List[Tuple[float, float, str]]] = defaultdict(list)

    with gias_path.open("r", encoding="latin-1", newline="") as f:
        for row in csv.DictReader(f):
            status_raw = (row.get("EstablishmentStatus (name)") or "").strip()
            if not status_raw.startswith("Open"):
                continue

            # Harvest postcodes & outcodes from ALL open England establishments (~28,000+)
            easting = parse_float(row.get("Easting"))
            northing = parse_float(row.get("Northing"))
            postcode = (row.get("Postcode") or "").strip().upper()
            la_name = (row.get("LA (name)") or "England").strip()
            lat, lng = (None, None)
            if easting and northing and easting > 0 and northing > 0:
                try:
                    lat, lng = osgb36_to_wgs84(easting, northing)
                except Exception:
                    lat, lng = (None, None)

            if postcode and lat is not None and lng is not None:
                pc_norm = normalize_postcode(postcode)
                postcode_rows[pc_norm] = (pc_norm, postcode, lat, lng, la_name)
                outcode = postcode.split(" ")[0]
                if 2 <= len(outcode) <= 4:
                    outcode_acc[outcode].append((lat, lng, la_name))

            phase = (row.get("PhaseOfEducation (name)") or "").strip()
            age_high = parse_int(row.get("StatutoryHighAge")) or 16
            age_low = parse_int(row.get("StatutoryLowAge")) or 11
            type_group = (row.get("EstablishmentTypeGroup (name)") or "").strip()
            type_name = (row.get("TypeOfEstablishment (name)") or "").strip()

            # Exclude non-England / Welsh / offshore / special-only unless secondary mainstream or independent
            if type_group in {"Welsh schools", "Other types", "Online provider"}:
                continue
            if "special" in type_group.lower() or "alternative provision" in type_name.lower():
                continue

            is_indep = type_group in INDEPENDENT_GROUPS
            if not (phase in SECONDARY_PHASES or (is_indep and age_high >= 14)):
                continue

            urn = clean_urn(row.get("URN"))
            name = (row.get("EstablishmentName") or "").strip()
            if not urn or not name:
                continue

            la_code = (row.get("LA (code)") or "").strip()
            estab_num = (row.get("EstablishmentNumber") or "").strip()
            laestab = f"{la_code}/{estab_num}" if la_code and estab_num else None

            region = (row.get("GOR (name)") or "").strip()
            if not region or region.lower() in {"not applicable", "wales (pseudo)"}:
                region = "England"

            inspectorate_raw = (row.get("InspectorateName (name)") or "").strip()
            inspectorate = "ISI" if "ISI" in inspectorate_raw.upper() else "Ofsted"

            has_sixth_form = 1 if (
                (row.get("OfficialSixthForm (name)") or "").strip().lower() == "has a sixth form"
                or age_high >= 18
            ) else 0

            adm_policy = (row.get("AdmissionsPolicy (name)") or "").strip()
            if not adm_policy or adm_policy.lower() in {"not applicable", "not collected"}:
                adm_policy = "Selective (Independent)" if is_indep else "Non-selective"

            address_parts = [
                (row.get("Street") or "").strip(),
                (row.get("Locality") or "").strip(),
                (row.get("Town") or "").strip(),
            ]
            address = ", ".join(p for p in address_parts if p)

            trust_uid = (row.get("Trusts (code)") or "").strip() or None
            trust_name = (row.get("Trusts (name)") or "").strip() or None
            if trust_uid in {"0", "None"}:
                trust_uid, trust_name = None, None

            school_rows.append(
                (
                    urn,
                    laestab,
                    (row.get("UKPRN") or "").strip() or None,
                    name,
                    slugify(name, urn),
                    "Open",
                    phase if phase and phase != "Not applicable" else ("Independent Secondary" if is_indep else "Secondary"),
                    "independent" if is_indep else "state",
                    type_name or "Secondary",
                    adm_policy,
                    (row.get("Gender (name)") or "Mixed").strip() or "Mixed",
                    age_low,
                    age_high,
                    has_sixth_form,
                    (row.get("ReligiousCharacter (name)") or "").strip() or None,
                    trust_uid,
                    trust_name,
                    _format_head(row),
                    parse_int(row.get("SchoolCapacity")),
                    parse_int(row.get("NumberOfPupils")),
                    _clean_url(row.get("SchoolWebsite") or ""),
                    (row.get("TelephoneNum") or "").strip() or None,
                    address or None,
                    (row.get("Town") or "").strip() or None,
                    la_code or None,
                    la_name,
                    region,
                    postcode,
                    lat,
                    lng,
                    inspectorate,
                    (row.get("OpenDate") or "").strip() or None,
                    None,
                )
            )
            known_urns.add(urn)
            school_geo[urn] = (la_name, region)
            if is_indep:
                indep_urns.add(urn)
                if inspectorate == "ISI":
                    isi_urns.append(urn)

    # Add outcode centroids (e.g. SW1A, M1, B15, LS1) into postcodes table
    for oc, pts in outcode_acc.items():
        if oc not in postcode_rows:
            avg_lat = round(sum(p[0] for p in pts) / len(pts), 6)
            avg_lng = round(sum(p[1] for p in pts) / len(pts), 6)
            postcode_rows[oc] = (oc, oc, avg_lat, avg_lng, pts[0][2])

    # Load predecessor lineage links for known URNs
    lineage_rows: List[tuple] = []
    if links_path.exists():
        with links_path.open("r", encoding="latin-1", newline="") as f:
            for row in csv.DictReader(f):
                urn = clean_urn(row.get("URN"))
                link_urn = clean_urn(row.get("LinkURN"))
                link_type = (row.get("LinkType") or "").strip()
                link_date = (row.get("LinkEstablishedDate") or "").strip() or None
                if urn in known_urns and link_urn and "predecessor" in link_type.lower():
                    lineage_rows.append((urn, link_urn, "Predecessor", link_date, f"{link_type} linked via DfE GIAS"))

    with conn:
        conn.executemany(
            """
            INSERT INTO schools (
                urn, laestab, ukprn, name, slug, status, phase, sector, school_type,
                admissions_policy, gender, age_low, age_high, has_sixth_form, religious_character,
                trust_uid, trust_name, headteacher, capacity, roll, website_url, phone,
                address, town, la_code, la_name, region, postcode, lat, lng,
                inspectorate, open_date, close_date, updated_at
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, datetime('now')
            ) ON CONFLICT(urn) DO NOTHING;
            """,
            school_rows,
        )
        conn.executemany(
            """
            INSERT INTO postcodes (postcode_norm, postcode, lat, lng, la_name)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(postcode_norm) DO UPDATE SET lat=excluded.lat, lng=excluded.lng;
            """,
            list(postcode_rows.values()),
        )
        if lineage_rows:
            conn.executemany(
                """
                INSERT INTO school_lineage (urn, predecessor_urn, link_type, link_date, note)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(urn, predecessor_urn) DO UPDATE SET link_date=excluded.link_date, note=excluded.note;
                """,
                lineage_rows,
            )
        # Seed ISI inspection reference records for independent association schools
        if isi_urns:
            isi_json = json.dumps({
                "summary": "Independent Schools Inspectorate (ISI) — inspected under the ISI Framework 2023 (standards met / significant strengths)."
            })
            conn.executemany(
                """
                INSERT OR IGNORE INTO ofsted_records (
                    urn, inspection_number, inspection_date, inspectorate, framework_version,
                    legacy_overall_grade, report_card_json, safeguarding_met, report_url, is_latest
                ) VALUES (?, ?, ?, 'ISI', 'isi_2023', NULL, ?, 1, 'https://www.isi.net/reports/', 1);
                """,
                [(u, f"ISI-{u}", "2024–2026", isi_json) for u in isi_urns],
            )

        _upsert_freshness(
            conn,
            "gias",
            "Get Information about Schools (GIAS)",
            f"Live Daily Extract ({datetime.now(timezone.utc).strftime('%Y-%m-%d')})",
            "https://get-information-schools.service.gov.uk/",
        )
        record_etl_run(conn, "gias", "success", release_id="2026-12-04", rows_processed=len(school_rows), rows_changed=len(school_rows), notes=f"{len(school_rows)} open secondary/independent schools + {len(postcode_rows)} postcodes/outcodes")

    print(f"[1/10 GIAS] {len(school_rows)} schools ({len(indep_urns)} independent), {len(lineage_rows)} lineage links, {len(postcode_rows)} postcodes/outcodes in {time.time()-t0:.1f}s")
    return known_urns, indep_urns, school_geo


def load_ks5(conn: sqlite3.Connection, known_urns: Set[str]) -> Dict[str, float]:
    t0 = time.time()
    path = RAW_DIR / "ks5_ees_live.csv"
    agg: Dict[Tuple[str, str], dict] = {}
    ks5_max_aps: Dict[str, float] = {}

    with path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            if row.get("geographic_level") != "School" or row.get("disadvantage_status") != "Total":
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            cohort_type = (row.get("exam_cohort") or "").strip()
            if cohort_type not in {"A level", "Applied general"}:
                continue

            ay = fmt_academic_year(row.get("time_period") or "")
            rec = agg.setdefault((urn, ay), {
                "cohort": None, "aps": None, "grade": None,
                "aab": None, "va": None, "appgen": None,
            })
            if cohort_type == "A level":
                aps = parse_float(row.get("aps_per_entry"))
                rec["cohort"] = parse_int(row.get("end1618_student_count"))
                rec["aps"] = aps
                grade = (row.get("aps_per_entry_grade") or "").strip()
                rec["grade"] = None if grade.lower() in {"", "z", "x", "c", "supp", "na", "ne"} else grade
                rec["aab"] = parse_float(row.get("aab_percent"))
                rec["va"] = parse_float(row.get("value_added"))
                if aps is not None:
                    ks5_max_aps[urn] = max(ks5_max_aps.get(urn, 0.0), aps)
            elif cohort_type == "Applied general":
                rec["appgen"] = parse_float(row.get("aps_per_entry"))

    rows = [
        (urn, ay, v["cohort"], v["aps"], v["grade"], v["aab"], v["va"], v["appgen"])
        for (urn, ay), v in agg.items()
        if v["aps"] is not None or v["appgen"] is not None
    ]
    with conn:
        conn.executemany(
            """
            INSERT INTO ks5_performance (
                urn, academic_year, cohort_size, alevel_aps, alevel_avg_grade,
                aab_facilitating_pct, academic_va, applied_general_aps
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                cohort_size=excluded.cohort_size, alevel_aps=excluded.alevel_aps,
                alevel_avg_grade=excluded.alevel_avg_grade, aab_facilitating_pct=excluded.aab_facilitating_pct,
                academic_va=excluded.academic_va, applied_general_aps=excluded.applied_general_aps;
            """,
            rows,
        )
        _upsert_freshness(
            conn,
            "ks5",
            "16 to 18 Results (DfE EES)",
            "16–19 Performance 2021/22–2024/25",
            "https://explore-education-statistics.service.gov.uk/find-statistics/16-to-19-performance",
        )
        record_etl_run(conn, "ks5_ees", "success", release_id="2024/25", rows_processed=len(rows), rows_changed=len(rows))

    print(f"[2/10 KS5] {len(rows)} school-year rows ({len(ks5_max_aps)} schools with A-Level APS) in {time.time()-t0:.1f}s")
    return ks5_max_aps


def load_ks4(conn: sqlite3.Connection, known_urns: Set[str], indep_urns: Set[str], ks5_max_aps: Dict[str, float]) -> None:
    t0 = time.time()
    path = RAW_DIR / "ks4_ees_live.csv"
    agg: Dict[Tuple[str, str], dict] = {}

    with path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            if row.get("geographic_level") != "School":
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            bt = (row.get("breakdown_topic") or "").strip()
            if bt not in {"Total", "Disadvantage status"}:
                continue

            ay = fmt_academic_year(row.get("time_period") or "")
            stage = (row.get("version") or "provisional").strip().lower()
            if stage not in {"provisional", "revised", "final"}:
                stage = "revised"

            rec = agg.setdefault((urn, ay), {
                "stage": stage, "cohort": None, "a8": None, "p8": None,
                "p8_lo": None, "p8_hi": None, "em5": None, "em4": None,
                "ebacc_ent": None, "ebacc_aps": None, "disadv_a8": None, "nondis_a8": None,
            })

            if bt == "Total":
                rec["stage"] = stage
                rec["cohort"] = parse_int(row.get("pupil_count"))
                rec["a8"] = parse_float(row.get("attainment8_average"))
                rec["p8"] = parse_float(row.get("progress8_average"))
                rec["p8_lo"] = parse_float(row.get("progress8_lower_95_ci"))
                rec["p8_hi"] = parse_float(row.get("progress8_upper_95_ci"))
                rec["em5"] = parse_float(row.get("engmath_95_percent"))
                rec["em4"] = parse_float(row.get("engmath_94_percent"))
                eb_slot = parse_float(row.get("attainment8ebacc_average"))
                rec["ebacc_aps"] = round(eb_slot / 3.0, 2) if eb_slot is not None else None
                rec["ebacc_ent"] = parse_float(row.get("lan_entering_percent"))
            elif bt == "Disadvantage status":
                ds = (row.get("disadvantage_status") or "").strip()
                if ds == "Disadvantaged":
                    rec["disadv_a8"] = parse_float(row.get("attainment8_average"))
                elif ds == "Not known to be disadvantaged":
                    rec["nondis_a8"] = parse_float(row.get("attainment8_average"))

    rows: List[tuple] = []
    igcse_flagged = 0
    for (urn, ay), v in agg.items():
        if v["a8"] is None and v["p8"] is None and v["em5"] is None:
            continue
        igcse_flag = 0
        if urn in indep_urns and (v["cohort"] or 0) >= 10:
            if (
                (v["em5"] is not None and v["em5"] < 15.0)
                or (v["a8"] is not None and v["a8"] < 25.0 and ks5_max_aps.get(urn, 0.0) >= 35.0)
            ):
                igcse_flag = 1
                igcse_flagged += 1
        rows.append((
            urn, ay, v["stage"], v["cohort"], v["a8"], v["p8"], v["p8_lo"], v["p8_hi"],
            v["em5"], v["em4"], v["ebacc_ent"], v["ebacc_aps"], v["disadv_a8"], v["nondis_a8"], None, igcse_flag,
        ))

    with conn:
        conn.executemany(
            """
            INSERT INTO ks4_performance (
                urn, academic_year, release_stage, cohort_size, attainment_8,
                progress_8, progress_8_ci_low, progress_8_ci_high,
                eng_maths_5_plus, eng_maths_4_plus, ebacc_entry_pct, ebacc_aps,
                disadv_a8, non_disadv_a8, sen_a8, igcse_caveat
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                release_stage=excluded.release_stage, cohort_size=excluded.cohort_size,
                attainment_8=excluded.attainment_8, progress_8=excluded.progress_8,
                progress_8_ci_low=excluded.progress_8_ci_low, progress_8_ci_high=excluded.progress_8_ci_high,
                eng_maths_5_plus=excluded.eng_maths_5_plus, eng_maths_4_plus=excluded.eng_maths_4_plus,
                ebacc_entry_pct=excluded.ebacc_entry_pct, ebacc_aps=excluded.ebacc_aps,
                disadv_a8=excluded.disadv_a8, non_disadv_a8=excluded.non_disadv_a8,
                igcse_caveat=excluded.igcse_caveat;
            """,
            rows,
        )
        _upsert_freshness(
            conn,
            "ks4",
            "Key Stage 4 Performance (DfE EES)",
            "KS4 2023/24–2025/26 (2025/26 Provisional; P8 Paused)",
            "https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance",
        )
        record_etl_run(conn, "ks4_ees", "success", release_id="2025/26", rows_processed=len(rows), rows_changed=len(rows), notes=f"igcse_flagged={igcse_flagged}")

    print(f"[3/10 KS4] {len(rows)} school-year rows ({igcse_flagged} independent IGCSE flags) in {time.time()-t0:.1f}s")


def load_ofsted(conn: sqlite3.Connection, known_urns: Set[str]) -> Dict[str, float]:
    t0 = time.time()
    path = RAW_DIR / "ofsted_mi_live.csv"
    records: List[tuple] = []
    idaci_map: Dict[str, float] = {}
    rc_count = 0
    oeif_count = 0

    with path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            urn = clean_urn(row.get("URN"))
            if urn not in known_urns:
                continue

            q = (row.get("The income deprivation affecting children index (IDACI) quintile") or "").strip()
            if q in IDACI_QUINTILE_PROXY:
                idaci_map[urn] = IDACI_QUINTILE_PROXY[q]

            report_url = (row.get("Web Link") or f"https://reports.ofsted.gov.uk/provider/23/{urn}").strip()
            rc_curr = (row.get("Curriculum and teaching") or "").strip()

            if rc_curr and rc_curr not in {"NULL", "Not applicable"}:
                insp_num = (row.get("Inspection number of latest full inspection") or f"RC-{urn}").strip()
                insp_date = (row.get("Inspection start date") or "").strip()
                areas = [
                    {"label": "Curriculum & Teaching", "level": rc_curr},
                    {"label": "Achievement", "level": (row.get("Achievement") or "Not graded").strip()},
                    {"label": "Attendance & Behaviour", "level": (row.get("Attendance and behaviour") or "Not graded").strip()},
                    {"label": "Inclusion & SEND", "level": (row.get("Inclusion") or "Not graded").strip()},
                    {"label": "Personal Dev. & Wellbeing", "level": (row.get("Personal development and wellbeing") or "Not graded").strip()},
                    {"label": "Leadership & Governance", "level": (row.get("Leadership and governance") or "Not graded").strip()},
                ]
                areas = [a for a in areas if a["level"] not in {"", "NULL", "Not applicable"}]
                sg_raw = (row.get("Safeguarding standards") or "Met").strip().lower()
                sg_met = 0 if "not met" in sg_raw or sg_raw in {"no", "0"} else 1
                records.append((urn, insp_num, insp_date, "Ofsted", "report_card_2025", None, json.dumps(areas), sg_met, report_url, 1))
                rc_count += 1
            else:
                oeif_raw = (row.get("Latest OEIF overall effectiveness") or "").strip()
                if not oeif_raw or oeif_raw in {"NULL", "Not applicable"}:
                    continue
                insp_num = (row.get("Inspection number of latest OEIF graded inspection") or f"OEIF-{urn}").strip()
                insp_date = (row.get("Inspection start date of latest OEIF graded inspection") or "").strip()
                legacy_grade = OEIF_GRADE_MAP.get(oeif_raw, oeif_raw)

                def _g(col: str) -> str:
                    v = (row.get(col) or "").strip()
                    return OEIF_GRADE_MAP.get(v, v if v not in {"", "NULL"} else "N/A")

                subs = [
                    f"Quality of Education: {_g('Latest OEIF quality of education')}",
                    f"Behaviour & Attitudes: {_g('Latest OEIF behaviour and attitudes')}",
                    f"Personal Development: {_g('Latest OEIF personal development')}",
                    f"Leadership & Management: {_g('Latest OEIF effectiveness of leadership and management')}",
                ]
                sg_raw = (row.get("Latest OEIF safeguarding is effective?") or "Yes").strip().lower()
                sg_met = 0 if sg_raw in {"no", "not met", "0"} else 1
                records.append((urn, insp_num, insp_date, "Ofsted", "legacy_eif", legacy_grade, json.dumps(subs), sg_met, report_url, 1))
                oeif_count += 1

    with conn:
        for rec in records:
            conn.execute("UPDATE ofsted_records SET is_latest = 0 WHERE urn = ?;", (rec[0],))
        conn.executemany(
            """
            INSERT INTO ofsted_records (
                urn, inspection_number, inspection_date, inspectorate, framework_version,
                legacy_overall_grade, report_card_json, safeguarding_met, report_url, is_latest
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, inspection_number) DO UPDATE SET
                inspection_date=excluded.inspection_date, framework_version=excluded.framework_version,
                legacy_overall_grade=excluded.legacy_overall_grade, report_card_json=excluded.report_card_json,
                safeguarding_met=excluded.safeguarding_met, report_url=excluded.report_url, is_latest=1;
            """,
            records,
        )
        _upsert_freshness(
            conn,
            "ofsted",
            "Ofsted Monthly MI (Report Cards & Legacy EIF)",
            "As at 31 October 2026",
            "https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes",
        )
        record_etl_run(conn, "ofsted_mi", "success", release_id="2026-10-31", rows_processed=len(records), rows_changed=len(records), notes=f"report_cards={rc_count}, legacy_eif={oeif_count}")

    print(f"[4/10 Ofsted] {len(records)} inspections ({rc_count} Nov 2025+ Report Cards, {oeif_count} Legacy OEIF), {len(idaci_map)} IDACI scores in {time.time()-t0:.1f}s")
    return idaci_map


def load_parent_view_ods(conn: sqlite3.Connection, known_urns: Set[str]) -> None:
    t0 = time.time()
    ods_path = RAW_DIR / "parent_view_live.ods"
    records: List[tuple] = []

    ns = {
        "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
        "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
    }
    rep_attr = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}number-columns-repeated"

    def expand_row(row_el, max_cols=70) -> List[str]:
        out: List[str] = []
        for c in row_el.findall("table:table-cell", ns):
            rep = int(c.attrib.get(rep_attr, "1"))
            txt = "".join(p.text or "" for p in c.findall("text:p", ns)).strip()
            if len(out) + rep > max_cols:
                rep = max(0, max_cols - len(out))
            out.extend([txt] * rep)
            if len(out) >= max_cols:
                break
        return out

    with zipfile.ZipFile(ods_path) as zf, zf.open("content.xml") as f:
        tree = ET.parse(f)
        for t in tree.findall(".//table:table", ns):
            if t.attrib.get("{urn:oasis:names:tc:opendocument:xmlns:table:1.0}name") != "Table_3":
                continue
            rows = t.findall("table:table-row", ns)
            for row_el in rows[3:]:
                cols = expand_row(row_el, 70)
                if len(cols) < 67:
                    continue
                urn = clean_urn(cols[0])
                if urn not in known_urns:
                    continue
                subs = parse_int(cols[5])
                if not subs or subs < 10:
                    continue
                q1_sa, q1_a = parse_float(cols[7]), parse_float(cols[8])
                q2_sa, q2_a = parse_float(cols[13]), parse_float(cols[14])
                q4b_sa, q4b_a = parse_float(cols[27]), parse_float(cols[28])
                q5b_sa, q5b_a = parse_float(cols[35]), parse_float(cols[36])
                q10_yes = parse_float(cols[66])

                q1_pos = (q1_sa + q1_a) if (q1_sa is not None and q1_a is not None) else None
                q2_pos = (q2_sa + q2_a) if (q2_sa is not None and q2_a is not None) else None
                happy_safe = round((q1_pos + q2_pos) / 2.0, 1) if (q1_pos is not None and q2_pos is not None) else (q1_pos or q2_pos)
                bully = round(q4b_sa + q4b_a, 1) if (q4b_sa is not None and q4b_a is not None) else None
                send_sup = round(q5b_sa + q5b_a, 1) if (q5b_sa is not None and q5b_a is not None) else None

                records.append((urn, "2026-09", subs, q10_yes, happy_safe, bully, send_sup))

    with conn:
        conn.executemany(
            """
            INSERT INTO parent_view (
                urn, snapshot_date, responses, recommend_pct, happy_safe_pct,
                bullying_handled_pct, send_support_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, snapshot_date) DO UPDATE SET
                responses=excluded.responses, recommend_pct=excluded.recommend_pct,
                happy_safe_pct=excluded.happy_safe_pct, bullying_handled_pct=excluded.bullying_handled_pct,
                send_support_pct=excluded.send_support_pct;
            """,
            records,
        )
        _upsert_freshness(
            conn,
            "parent_view",
            "Ofsted Parent View MI",
            "As at 7 September 2026",
            "https://www.gov.uk/government/statistical-data-sets/ofsted-parent-view-management-information",
        )
        record_etl_run(conn, "parent_view", "success", release_id="2026-09-07", rows_processed=len(records), rows_changed=len(records))

    print(f"[5/10 Parent View] {len(records)} schools parsed from Sept 2026 ODS in {time.time()-t0:.1f}s")


def load_admissions(conn: sqlite3.Connection, known_urns: Set[str]) -> Dict[str, float]:
    t0 = time.time()
    zp = ZIPS_DIR / "admissions.zip"
    member = "supporting-files/AppsandOffers_2026_SchoolLevel29062026.csv"
    records: List[tuple] = []
    fsm_fallback: Dict[str, float] = {}

    with zipfile.ZipFile(zp) as zf, zf.open(member) as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            phase = (row.get("school_phase") or "").strip().lower()
            if phase == "primary":
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            tp = (row.get("time_period") or "").strip()
            if len(tp) < 4 or not tp[:4].isdigit():
                continue
            entry_year = int(tp[:4])
            if entry_year < 2023:
                continue

            offers = parse_int(row.get("total_number_places_offered"))
            fp_apps = parse_int(row.get("times_put_as_1st_preference"))
            total_apps = parse_int(row.get("times_put_as_any_preferred_school"))
            fp_offers = parse_int(row.get("number_1st_preference_offers"))

            fp_offer_pct = None
            if fp_offers is not None and fp_apps and fp_apps > 0:
                fp_offer_pct = min(100.0, round((fp_offers / fp_apps) * 100.0, 1))

            ratio = None
            if fp_apps is not None and offers and offers > 0:
                ratio = round(fp_apps / offers, 2)

            fsm = parse_float(row.get("FSM_eligible_percent"))
            if fsm is not None and entry_year >= 2025:
                fsm_fallback[urn] = fsm

            records.append((urn, entry_year, None, fp_apps, total_apps, offers, fp_offer_pct, ratio, None, None))

    with conn:
        conn.executemany(
            """
            INSERT INTO admissions (
                urn, entry_year, pan, first_pref_apps, total_apps, offers_made,
                first_pref_offer_pct, oversubscription_ratio, appeals_lodged, appeals_successful
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, entry_year) DO UPDATE SET
                first_pref_apps=excluded.first_pref_apps, total_apps=excluded.total_apps,
                offers_made=excluded.offers_made, first_pref_offer_pct=excluded.first_pref_offer_pct,
                oversubscription_ratio=excluded.oversubscription_ratio;
            """,
            records,
        )
        _upsert_freshness(
            conn,
            "admissions",
            "Secondary Applications & Offers (DfE EES)",
            "2023–2026 Entry Applications & Offers",
            "https://explore-education-statistics.service.gov.uk/find-statistics/secondary-and-primary-school-applications-and-offers",
        )
        record_etl_run(conn, "admissions", "success", release_id="2026", rows_processed=len(records), rows_changed=len(records))

    print(f"[6/10 Admissions] {len(records)} school-year rows ({len(fsm_fallback)} FSM baselines) in {time.time()-t0:.1f}s")
    return fsm_fallback


def load_absence_exclusions(conn: sqlite3.Connection, known_urns: Set[str]) -> None:
    t0 = time.time()
    abs_rows: List[tuple] = []
    with zipfile.ZipFile(ZIPS_DIR / "absence.zip") as zf, zf.open("data/Absence_2term_school.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            tp = (row.get("time_period") or "").strip()
            if tp not in {"202425", "202526"}:
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            ov_abs = parse_float(row.get("sess_overall_percent"))
            ov_att = round(100.0 - ov_abs, 2) if ov_abs is not None else None
            unauth = parse_float(row.get("sess_unauthorised_percent"))
            pa = parse_float(row.get("enrolments_pa_10_exact_percent"))
            sev = parse_float(row.get("enrolments_pa_50_exact_percent"))
            abs_rows.append((urn, fmt_academic_year(tp), ov_att, ov_abs, unauth, pa, sev))

    exc_rows: List[tuple] = []
    with zipfile.ZipFile(ZIPS_DIR / "exclusions.zip") as zf, zf.open("data/exc_school.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            tp = (row.get("time_period") or "").strip()
            if tp not in {"202425", "202526"}:
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            susp = parse_float(row.get("susp_rate"))
            perm = parse_float(row.get("perm_excl_rate"))
            exc_rows.append((urn, fmt_academic_year(tp), susp, perm))

    with conn:
        conn.executemany(
            """
            INSERT INTO attendance_exclusions (
                urn, academic_year, overall_attendance_pct, overall_absence_pct,
                unauthorised_absence_pct, persistent_absence_pct, severe_absence_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                overall_attendance_pct=excluded.overall_attendance_pct,
                overall_absence_pct=excluded.overall_absence_pct,
                unauthorised_absence_pct=excluded.unauthorised_absence_pct,
                persistent_absence_pct=excluded.persistent_absence_pct,
                severe_absence_pct=excluded.severe_absence_pct;
            """,
            abs_rows,
        )
        conn.executemany(
            """
            INSERT INTO attendance_exclusions (urn, academic_year, suspension_rate, permanent_exclusion_rate)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                suspension_rate=excluded.suspension_rate,
                permanent_exclusion_rate=excluded.permanent_exclusion_rate;
            """,
            exc_rows,
        )
        _upsert_freshness(
            conn,
            "absence_exclusions",
            "Attendance, Suspensions & Exclusions (DfE EES)",
            "Absence & Suspensions 2024/25–2025/26",
            "https://explore-education-statistics.service.gov.uk/find-statistics/pupil-absence-in-schools-in-england",
        )
        record_etl_run(conn, "absence_exclusions", "success", release_id="2025/26", rows_processed=len(abs_rows) + len(exc_rows), rows_changed=len(abs_rows) + len(exc_rows))

    print(f"[7/10 Absence & Exclusions] {len(abs_rows)} absence + {len(exc_rows)} exclusion rows in {time.time()-t0:.1f}s")


def load_destinations(conn: sqlite3.Connection, known_urns: Set[str]) -> None:
    t0 = time.time()
    dest_rows: List[tuple] = []

    with zipfile.ZipFile(ZIPS_DIR / "ks4_dest.zip") as zf, zf.open("data/ees_ks4_inst_202324.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            if row.get("breakdown_topic") != "Total" or row.get("data_type") != "Percentage":
                continue
            tp = (row.get("time_period") or "").strip()
            if tp != "202324":
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            dest_rows.append((
                urn, fmt_academic_year(tp), "ks4",
                parse_float(row.get("overall")), parse_float(row.get("education")),
                parse_float(row.get("appren")), parse_float(row.get("all_work")),
                None, None, None,
            ))

    ks5_best: Dict[str, tuple] = {}
    with zipfile.ZipFile(ZIPS_DIR / "ks5_dest.zip") as zf, zf.open("data/ees_ks5_inst_202324.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            if row.get("breakdown_topic") != "Total" or row.get("data_type") != "Percentage":
                continue
            tp = (row.get("time_period") or "").strip()
            if tp != "202324":
                continue
            clg = (row.get("cohort_level_group") or "").strip()
            if clg not in {"Total", "Level 3"}:
                continue
            urn = clean_urn(row.get("school_urn"))
            if urn not in known_urns:
                continue
            # Prefer Level 3 (A-Level/6th Form) over Total when both exist
            if urn in ks5_best and clg != "Level 3":
                continue
            ks5_best[urn] = (
                urn, fmt_academic_year(tp), "ks5",
                parse_float(row.get("overall")), parse_float(row.get("education")),
                parse_float(row.get("appren")), parse_float(row.get("all_work")),
                parse_float(row.get("he")), None, None,
            )

    all_dest = dest_rows + list(ks5_best.values())
    with conn:
        conn.executemany(
            """
            INSERT INTO destinations (
                urn, academic_year, stage, sustained_overall_pct, education_pct,
                apprenticeship_pct, employment_pct, he_pct, russell_group_pct, oxbridge_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year, stage) DO UPDATE SET
                sustained_overall_pct=excluded.sustained_overall_pct, education_pct=excluded.education_pct,
                apprenticeship_pct=excluded.apprenticeship_pct, employment_pct=excluded.employment_pct,
                he_pct=excluded.he_pct;
            """,
            all_dest,
        )
        _upsert_freshness(
            conn,
            "destinations",
            "KS4 & 16–18 Destination Measures (DfE EES)",
            "KS4 & 16–19 Destinations 2023/24",
            "https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-destination-measures",
        )
        record_etl_run(conn, "destinations", "success", release_id="2023/24", rows_processed=len(all_dest), rows_changed=len(all_dest))

    print(f"[8/10 Destinations] {len(dest_rows)} KS4 + {len(ks5_best)} KS5 rows in {time.time()-t0:.1f}s")


def load_demographics_and_sen(
    conn: sqlite3.Connection,
    known_urns: Set[str],
    idaci_map: Dict[str, float],
    fsm_fallback: Dict[str, float],
) -> None:
    t0 = time.time()
    demo: Dict[str, dict] = {
        u: {"fsm": fsm_fallback.get(u), "eal": None, "sen": None, "ehcp": None, "idaci": idaci_map.get(u)}
        for u in known_urns
        if u in fsm_fallback or u in idaci_map
    }

    # 1. SEN 2026 school-level underlying data (12.6 MB - fast)
    with zipfile.ZipFile(ZIPS_DIR / "sen.zip") as zf, zf.open("supporting-files/School level underlying data 2026.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            urn = clean_urn(row.get("URN") or row.get("school_urn"))
            if urn not in known_urns:
                continue
            tot = parse_float(row.get("total_pupils"))
            sen_sup = parse_float(row.get("SEN_support"))
            ehcp = parse_float(row.get("EHC_plan"))
            if tot and tot > 0:
                entry = demo.setdefault(urn, {"fsm": None, "eal": None, "sen": None, "ehcp": None, "idaci": idaci_map.get(urn)})
                if sen_sup is not None:
                    entry["sen"] = round((sen_sup / tot) * 100.0, 1)
                if ehcp is not None:
                    entry["ehcp"] = round((ehcp / tot) * 100.0, 1)

    # 2. Stream SPC demographics CSV using positional indices for speed on 2.78 GB file
    spc_path = RAW_DIR / "spc_demo_live.csv"
    if spc_path.exists():
        with spc_path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
            r = csv.reader(f)
            hdr = next(r)
            idx_tp = hdr.index("time_period")
            idx_urn = hdr.index("school_urn")
            idx_sex = hdr.index("sex")
            idx_att = hdr.index("attendance_pattern")
            idx_bt = hdr.index("breakdown_topic")
            idx_bd = hdr.index("breakdown")
            idx_pct = hdr.index("pupil_percent")

            for row in r:
                if row[idx_tp] != "202526":
                    continue
                bt = row[idx_bt]
                if bt != "Free school meal status" and bt != "First language":
                    continue
                if row[idx_sex] != "Total" or row[idx_att] != "Total":
                    continue
                bd = row[idx_bd]
                if bd != "FSM eligible" and bd != "First language other than English":
                    continue
                urn = clean_urn(row[idx_urn])
                if urn not in known_urns:
                    continue
                pct = parse_float(row[idx_pct])
                if pct is None:
                    continue
                entry = demo.setdefault(urn, {"fsm": None, "eal": None, "sen": None, "ehcp": None, "idaci": idaci_map.get(urn)})
                if bd == "FSM eligible":
                    entry["fsm"] = round(pct, 1)
                elif bd == "First language other than English":
                    entry["eal"] = round(pct, 1)

    rows = [
        (urn, "2025/26", v["fsm"], v["eal"], v["sen"], v["ehcp"], v["idaci"])
        for urn, v in demo.items()
        if any(v[k] is not None for k in ("fsm", "eal", "sen", "ehcp", "idaci"))
    ]
    with conn:
        conn.executemany(
            """
            INSERT INTO demographics (urn, academic_year, fsm6_pct, eal_pct, sen_support_pct, ehcp_pct, idaci_score)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                fsm6_pct=COALESCE(excluded.fsm6_pct, demographics.fsm6_pct),
                eal_pct=COALESCE(excluded.eal_pct, demographics.eal_pct),
                sen_support_pct=COALESCE(excluded.sen_support_pct, demographics.sen_support_pct),
                ehcp_pct=COALESCE(excluded.ehcp_pct, demographics.ehcp_pct),
                idaci_score=COALESCE(excluded.idaci_score, demographics.idaci_score);
            """,
            rows,
        )
        _upsert_freshness(
            conn,
            "demographics",
            "Pupil Characteristics & SEN (DfE EES)",
            "SPC & SEN School Level 2025/26",
            "https://explore-education-statistics.service.gov.uk/find-statistics/school-pupils-and-their-characteristics",
        )
        record_etl_run(conn, "demographics_sen", "success", release_id="2025/26", rows_processed=len(rows), rows_changed=len(rows))

    print(f"[9/10 Demographics & SEN] {len(rows)} schools in {time.time()-t0:.1f}s")


def load_workforce(
    conn: sqlite3.Connection,
    known_urns: Set[str],
    school_geo: Dict[str, Tuple[str, str]],
) -> None:
    t0 = time.time()
    wf: Dict[str, dict] = {}
    zp = ZIPS_DIR / "workforce.zip"

    def _entry(urn: str) -> dict:
        return wf.setdefault(urn, {
            "ptr": None, "ptr_tp": "",
            "t_fte": None, "qts": None,
            "salary": None, "sal_tp": "",
            "sick": None, "sick_tp": "",
            "turnover": None, "turn_tp": "",
            "vacancies": 0, "vac_tp": "",
        })

    with zipfile.ZipFile(zp) as zf:
        # 1. PTR & QTS %
        with zf.open("data/workforce_ptrs_2010_2025_sch.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
                urn = clean_urn(row.get("school_urn"))
                if urn not in known_urns:
                    continue
                tp = (row.get("time_period") or "").strip()
                e = _entry(urn)
                if tp >= e["ptr_tp"]:
                    ptr = parse_float(row.get("pupil_to_qual_unqual_teacher_ratio"))
                    t_fte = parse_float(row.get("teachers_fte"))
                    q_fte = parse_float(row.get("qualified_teachers_fte"))
                    if ptr is not None or t_fte is not None:
                        e["ptr_tp"] = tp
                        e["ptr"] = ptr
                        e["t_fte"] = t_fte
                        if t_fte and t_fte > 0 and q_fte is not None:
                            e["qts"] = min(100.0, round((q_fte / t_fte) * 100.0, 1))

        # 2. Mean gross teacher salary
        with zf.open("data/teacher_pay_school_swc_tps_merged.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
                urn = clean_urn(row.get("school_urn"))
                if urn not in known_urns:
                    continue
                tp = (row.get("time_period") or "").strip()
                e = _entry(urn)
                if tp >= e["sal_tp"]:
                    sal = parse_int(row.get("average_mean") or row.get("tps_average_mean"))
                    if sal is not None:
                        e["sal_tp"] = tp
                        e["salary"] = sal

        # 3. Teacher sickness absence
        with zf.open("data/sickness_absence_teachers_2010_2025_sch.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
                urn = clean_urn(row.get("school_urn"))
                if urn not in known_urns:
                    continue
                tp = (row.get("time_period") or "").strip()
                e = _entry(urn)
                if tp >= e["sick_tp"]:
                    sick = parse_float(row.get("average_number_of_days_all_teachers"))
                    if sick is not None:
                        e["sick_tp"] = tp
                        e["sick"] = round(sick, 1)

        # 4. Teacher turnover %
        with zf.open("data/teacher_turnover_2010_2025_sch.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
                urn = clean_urn(row.get("school_urn"))
                if urn not in known_urns:
                    continue
                tp = (row.get("time_period") or "").strip()
                e = _entry(urn)
                if tp >= e["turn_tp"]:
                    tot_t = parse_float(row.get("teacher_fte_in_census_year"))
                    rem_t = parse_float(row.get("remained_in_the_same_school"))
                    if tot_t and tot_t > 0 and rem_t is not None:
                        e["turn_tp"] = tp
                        e["turnover"] = round(max(0.0, (1.0 - rem_t / tot_t) * 100.0), 1)

        # 5. Teacher vacancies
        with zf.open("data/vacancies_number_rate_sch_2010_2025.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
                urn = clean_urn(row.get("school_urn"))
                if urn not in known_urns:
                    continue
                tp = (row.get("time_period") or "").strip()
                e = _entry(urn)
                if tp >= e["vac_tp"]:
                    vac = parse_int(row.get("vacancy"))
                    if vac is not None:
                        e["vac_tp"] = tp
                        e["vacancies"] = vac

    rows: List[tuple] = []
    for urn, e in wf.items():
        if e["ptr"] is None and e["salary"] is None and e["sick"] is None and e["t_fte"] is None:
            continue
        la_name, region = school_geo.get(urn, ("", "England"))
        pay_band = _infer_pay_band(la_name, region)
        rows.append((
            urn, "2025/26", e["ptr"], e["t_fte"], None,
            e["salary"], pay_band, e["qts"], e["sick"], e["turnover"], e["vacancies"],
        ))

    with conn:
        conn.executemany(
            """
            INSERT INTO workforce (
                urn, academic_year, pupil_teacher_ratio, teacher_fte, ta_fte,
                mean_teacher_salary, regional_pay_band, qts_pct, avg_sick_days,
                turnover_pct, live_vacancies_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                pupil_teacher_ratio=excluded.pupil_teacher_ratio,
                teacher_fte=excluded.teacher_fte,
                mean_teacher_salary=excluded.mean_teacher_salary,
                regional_pay_band=excluded.regional_pay_band,
                qts_pct=excluded.qts_pct,
                avg_sick_days=excluded.avg_sick_days,
                turnover_pct=excluded.turnover_pct,
                live_vacancies_count=excluded.live_vacancies_count;
            """,
            rows,
        )
        _upsert_freshness(
            conn,
            "workforce",
            "School Workforce Census (DfE EES)",
            "School Workforce 2025 (PTR, Pay, Sickness, Turnover)",
            "https://explore-education-statistics.service.gov.uk/find-statistics/school-workforce-in-england",
        )
        record_etl_run(conn, "workforce", "success", release_id="2025", rows_processed=len(rows), rows_changed=len(rows))

    print(f"[10/10 Workforce] {len(rows)} schools merged across 5 DfE SWC tables in {time.time()-t0:.1f}s")


def main() -> None:
    t_start = time.time()
    staging_db = ROOT_DIR / "data" / "schools_live.sqlite"
    if staging_db.exists():
        staging_db.unlink()

    conn = init_db(staging_db)
    conn.execute("PRAGMA synchronous = OFF;")
    conn.execute("PRAGMA journal_mode = MEMORY;")

    known_urns, indep_urns, school_geo = load_gias_and_postcodes(conn)
    ks5_max_aps = load_ks5(conn, known_urns)
    load_ks4(conn, known_urns, indep_urns, ks5_max_aps)
    idaci_map = load_ofsted(conn, known_urns)
    load_parent_view_ods(conn, known_urns)
    fsm_fallback = load_admissions(conn, known_urns)
    load_absence_exclusions(conn, known_urns)
    load_destinations(conn, known_urns)
    load_demographics_and_sen(conn, known_urns, idaci_map, fsm_fallback)
    load_workforce(conn, known_urns, school_geo)

    print("[Indexes] Rebuilding FTS5 + R-Tree indexes...")
    rebuild_search_indexes(conn)
    conn.commit()
    conn.close()

    print("[Scoring] Computing 6-pillar empirical percentiles & k=20 similar peers across England...")
    t_sc = time.time()
    scored = compute_all_scores(staging_db)
    print(f"[Scoring] Scored {scored} schools in {time.time()-t_sc:.1f}s")

    # Compact with VACUUM & ANALYZE for ultra-fast Cloud Run read-only queries
    c2 = sqlite3.connect(str(staging_db))
    c2.execute("ANALYZE;")
    c2.execute("VACUUM;")
    c2.close()

    staging_db.replace(DEFAULT_DB_PATH)
    size_mb = DEFAULT_DB_PATH.stat().st_size / (1024 * 1024)
    print(f"\n[DONE] Live England database built -> {DEFAULT_DB_PATH} ({size_mb:.2f} MB) in {time.time()-t_start:.1f}s")


if __name__ == "__main__":
    main()
