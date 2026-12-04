"""DfE EES & Ofsted Ingestors for Attendance, Exclusions, Demographics, and Parent View.

Absence and Exclusions upsert non-destructively into `attendance_exclusions` using
COALESCE so termly/annual releases can update independently without overwriting each other.
"""

from __future__ import annotations

import csv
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


def ingest_absence_csv(
    csv_path: Path,
    academic_year: str = "2024/25",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE Pupil Absence school-level CSV into attendance_exclusions."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"absence_{academic_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=academic_year, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            overall_abs = parse_float(row.get("sess_overall_percent") or row.get("overall_absence_pct"))
            overall_att = parse_float(row.get("overall_attendance_pct"))
            if overall_att is None and overall_abs is not None:
                overall_att = round(100.0 - overall_abs, 2)
            unauth = parse_float(row.get("sess_unauthorised_percent") or row.get("unauthorised_absence_pct"))
            pa = parse_float(row.get("enrolments_pa_10_exact_percent") or row.get("persistent_absence_pct"))
            sev = parse_float(row.get("enrolments_pa_50_exact_percent") or row.get("severe_absence_pct"))

            records.append((urn, academic_year, overall_att, overall_abs, unauth, pa, sev))
            changed_urns.append(urn)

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
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('absence_exclusions', 'Attendance, Suspensions & Exclusions (DfE EES)', ?, ?, 'https://explore-education-statistics.service.gov.uk/data-catalogue')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"Absence & Exclusions {academic_year}", now_iso),
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_exclusions_csv(
    csv_path: Path,
    academic_year: str = "2024/25",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE Suspensions & Permanent Exclusions school-level CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"exclusions_{academic_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=academic_year, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            susp_rate = parse_float(row.get("susp_rate") or row.get("suspension_rate") or row.get("fixed_excl_rate"))
            perm_rate = parse_float(row.get("perm_excl_rate") or row.get("permanent_exclusion_rate"))
            records.append((urn, academic_year, susp_rate, perm_rate))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO attendance_exclusions (
                urn, academic_year, suspension_rate, permanent_exclusion_rate
            ) VALUES (?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                suspension_rate=excluded.suspension_rate,
                permanent_exclusion_rate=excluded.permanent_exclusion_rate;
            """,
            records,
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_demographics_csv(
    csv_path: Path,
    academic_year: str = "2025/26",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE Schools, Pupils & Their Characteristics (FSM6, EAL, SEN, EHCP, IDACI)."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"demographics_{academic_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=academic_year, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("urn") or row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            fsm6 = parse_float(row.get("% of pupils known to be eligible for free school meals") or row.get("fsm6_pct") or row.get("percent_fsm"))
            eal = parse_float(row.get("% of pupils whose first language is known or believed to be other than English") or row.get("eal_pct") or row.get("percent_eal"))
            sen = parse_float(row.get("% of pupils with SEN support") or row.get("sen_support_pct"))
            ehcp = parse_float(row.get("% of pupils with an EHC plan") or row.get("ehcp_pct"))
            idaci = parse_float(row.get("idaci_score") or row.get("IDACI"))
            records.append((urn, academic_year, fsm6, eal, sen, ehcp, idaci))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO demographics (
                urn, academic_year, fsm6_pct, eal_pct, sen_support_pct, ehcp_pct, idaci_score
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                fsm6_pct=COALESCE(excluded.fsm6_pct, demographics.fsm6_pct),
                eal_pct=COALESCE(excluded.eal_pct, demographics.eal_pct),
                sen_support_pct=COALESCE(excluded.sen_support_pct, demographics.sen_support_pct),
                ehcp_pct=COALESCE(excluded.ehcp_pct, demographics.ehcp_pct),
                idaci_score=COALESCE(excluded.idaci_score, demographics.idaci_score);
            """,
            records,
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_parent_view_csv(
    csv_path: Path,
    snapshot_date: str = "2026-10",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest Ofsted Parent View school-level management information CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"parent_view_{snapshot_date}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=snapshot_date, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("URN") or row.get("urn") or "").strip()
            responses = parse_int(row.get("Submissions") or row.get("responses") or row.get("Number of responses"))
            if not urn or not responses or responses < 10:
                continue

            rec = parse_float(row.get("Q14 Yes %") or row.get("recommend_pct") or row.get("Would recommend (%)"))
            happy = parse_float(row.get("Q1 Agree %") or row.get("happy_safe_pct") or row.get("Child happy (%)"))
            bully = parse_float(row.get("Q5 Agree %") or row.get("bullying_handled_pct") or row.get("Bullying handled (%)"))
            send_p = parse_float(row.get("Q8 Agree %") or row.get("send_support_pct") or row.get("SEND support (%)"))

            records.append((urn, snapshot_date, responses, rec, happy, bully, send_p))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO parent_view (
                urn, snapshot_date, responses, recommend_pct, happy_safe_pct,
                bullying_handled_pct, send_support_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, snapshot_date) DO UPDATE SET
                responses=excluded.responses,
                recommend_pct=excluded.recommend_pct,
                happy_safe_pct=excluded.happy_safe_pct,
                bullying_handled_pct=excluded.bullying_handled_pct,
                send_support_pct=excluded.send_support_pct;
            """,
            records,
        )
        record_etl_run(conn, source_key, "success", release_id=snapshot_date, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}
