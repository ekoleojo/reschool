"""DfE Explore Education Statistics (EES) KS4 Performance & Ofsted MI Ingestors.

Supports provisional -> revised idempotent upserts on (urn, academic_year),
automatic independent-school IGCSE distortion flagging, and dual Ofsted schema
ingestion (legacy EIF + Nov 2025+ multi-area Report Cards).
"""

from __future__ import annotations

import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

from common import (
    DEFAULT_DB_PATH,
    check_already_ingested,
    init_db,
    parse_float,
    parse_int,
    record_etl_run,
    sha256_file,
)


def ingest_ks4_csv(
    csv_path: Path,
    academic_year: str = "2025/26",
    release_stage: str = "provisional",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"ks4_{academic_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=release_stage, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    indep_urns = {
        r["urn"] for r in conn.execute("SELECT urn FROM schools WHERE sector = 'independent';").fetchall()
    }
    ks5_aps_map = {
        r["urn"]: r["alevel_aps"]
        for r in conn.execute("SELECT urn, MAX(alevel_aps) AS alevel_aps FROM ks5_performance GROUP BY urn;").fetchall()
    }

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            cohort = parse_int(row.get("t_pupils") or row.get("TPUP"))
            a8 = parse_float(row.get("attainment8_average") or row.get("ATT8SCR"))
            p8 = parse_float(row.get("progress8_average") or row.get("P8MEA"))
            p8_lo = parse_float(row.get("progress8_lower_95_ci") or row.get("P8CILOW"))
            p8_hi = parse_float(row.get("progress8_upper_95_ci") or row.get("P8CIUPP"))
            em5 = parse_float(row.get("engmath_95_percent") or row.get("PTL2BASICS_95"))
            em4 = parse_float(row.get("engmath_94_percent") or row.get("PTL2BASICS_94"))
            ebacc_ent = parse_float(row.get("ebacc_entering_percent") or row.get("PTEBACC_E_PTQ_EE"))
            ebacc_aps = parse_float(row.get("ebacc_aps_average") or row.get("EBACCAPS"))
            disadv_a8 = parse_float(row.get("attainment8_average_fsm6cla1a") or row.get("ATT8SCR_FSM6CLA1A"))
            nondis_a8 = parse_float(row.get("attainment8_average_nfsm6cla1a") or row.get("ATT8SCR_NFSM6CLA1A"))
            sen_a8 = parse_float(row.get("attainment8_average_sen") or row.get("ATT8SCR_SEN"))

            # Automatic IGCSE distortion detector for independent schools
            igcse_flag = 0
            if urn in indep_urns and (cohort or 0) >= 10:
                if (em5 is not None and em5 < 15.0) or (a8 is not None and a8 < 25.0 and (ks5_aps_map.get(urn) or 0) >= 35.0):
                    igcse_flag = 1

            records.append(
                (
                    urn, academic_year, release_stage, cohort, a8, p8, p8_lo, p8_hi,
                    em5, em4, ebacc_ent, ebacc_aps, disadv_a8, nondis_a8, sen_a8, igcse_flag,
                )
            )
            changed_urns.append(urn)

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
                release_stage=excluded.release_stage,
                cohort_size=excluded.cohort_size,
                attainment_8=excluded.attainment_8,
                progress_8=excluded.progress_8,
                progress_8_ci_low=excluded.progress_8_ci_low,
                progress_8_ci_high=excluded.progress_8_ci_high,
                eng_maths_5_plus=excluded.eng_maths_5_plus,
                eng_maths_4_plus=excluded.eng_maths_4_plus,
                ebacc_entry_pct=excluded.ebacc_entry_pct,
                ebacc_aps=excluded.ebacc_aps,
                disadv_a8=excluded.disadv_a8,
                non_disadv_a8=excluded.non_disadv_a8,
                sen_a8=excluded.sen_a8,
                igcse_caveat=excluded.igcse_caveat;
            """,
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('ks4', 'Key Stage 4 Performance (DfE EES)', ?, ?, 'https://explore-education-statistics.service.gov.uk/data-catalogue')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"KS4 {academic_year} ({release_stage.title()})", now_iso),
        )
        record_etl_run(conn, source_key, "success", release_id=release_stage, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_ofsted_csv(
    csv_path: Path,
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingests Ofsted Monthly MI CSV handling both Legacy EIF and Nov 2025+ Report Cards."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    if not force and check_already_ingested(conn, "ofsted_mi", file_hash):
        record_etl_run(conn, "ofsted_mi", "no_change", file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("URN") or "").strip()
            insp_num = (row.get("Inspection number") or row.get("InspectionNumber") or "").strip()
            insp_date = (row.get("Inspection start date") or row.get("InspectionDate") or "").strip()
            if not urn or not insp_num:
                continue

            # Detect renewed Nov 2025 Report Card columns vs legacy Overall Effectiveness
            rc_curriculum = (row.get("Curriculum and teaching") or "").strip()
            if rc_curriculum:
                framework = "report_card_2025"
                legacy_grade = None
                areas = [
                    {"label": "Curriculum & Teaching", "level": rc_curriculum},
                    {"label": "Achievement", "level": (row.get("Achievement") or "Not graded").strip()},
                    {"label": "Attendance & Behaviour", "level": (row.get("Attendance and behaviour") or "Not graded").strip()},
                    {"label": "Inclusion & SEND", "level": (row.get("Inclusion") or "Not graded").strip()},
                    {"label": "Leadership & Governance", "level": (row.get("Leadership and governance") or "Not graded").strip()},
                ]
                rc_json = json.dumps(areas)
            else:
                framework = "legacy_eif"
                legacy_grade = (row.get("Overall effectiveness") or "Not judged").strip()
                subs = [
                    f"Quality of Education: {row.get('Quality of education', 'N/A')}",
                    f"Behaviour & Attitudes: {row.get('Behaviour and attitudes', 'N/A')}",
                    f"Personal Development: {row.get('Personal development', 'N/A')}",
                    f"Leadership & Management: {row.get('Effectiveness of leadership and management', 'N/A')}",
                ]
                rc_json = json.dumps(subs)

            safeguarding_raw = (row.get("Safeguarding is effective?") or "Yes").strip().lower()
            safeguarding_met = 0 if safeguarding_raw in {"no", "not met", "0", "false"} else 1
            report_url = (row.get("Web link") or f"https://reports.ofsted.gov.uk/provider/23/{urn}").strip()

            records.append((urn, insp_num, insp_date, "Ofsted", framework, legacy_grade, rc_json, safeguarding_met, report_url, 1))
            changed_urns.append(urn)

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
                inspection_date=excluded.inspection_date,
                framework_version=excluded.framework_version,
                legacy_overall_grade=excluded.legacy_overall_grade,
                report_card_json=excluded.report_card_json,
                safeguarding_met=excluded.safeguarding_met,
                report_url=excluded.report_url,
                is_latest=1;
            """,
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('ofsted', 'Ofsted Monthly Management Information', ?, ?, 'https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"Ofsted MI ({now_iso[:7]})", now_iso),
        )
        record_etl_run(conn, "ofsted_mi", "success", file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}
