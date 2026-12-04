"""DfE EES Ingestors for Secondary Admissions, 16-18 (KS5) A-Levels, and Destinations.

Each ingestor validates headers, skips unchanged files by SHA-256 hash, performs
idempotent upserts, updates `data_freshness`, and returns changed URNs for CDN purge.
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


def ingest_admissions_csv(
    csv_path: Path,
    entry_year: int = 2026,
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE Secondary Applications & Offers school-level CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"admissions_{entry_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=str(entry_year), file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            phase = (row.get("school_phase") or row.get("phase_type_grouping") or "Secondary").strip().lower()
            if "primary" in phase and "all" not in phase:
                continue

            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            pan = parse_int(row.get("applications_received_pan") or row.get("pan") or row.get("published_admission_number"))
            fp_apps = parse_int(row.get("times_put_as_1st_preference") or row.get("first_preference_applications"))
            total_apps = parse_int(row.get("times_put_as_any_preferred_school") or row.get("total_applications"))
            offers = parse_int(row.get("total_number_of_offers") or row.get("offers_made"))
            fp_offers = parse_int(row.get("number_1st_preference_offers") or row.get("first_preference_offers"))
            fp_offer_pct = parse_float(row.get("proportion_1stprefs_v_1stprefoffers") or row.get("first_pref_offer_pct"))
            if fp_offer_pct is None and fp_offers is not None and fp_apps and fp_apps > 0:
                fp_offer_pct = round((fp_offers / fp_apps) * 100.0, 1)

            ratio = parse_float(row.get("oversubscription_ratio"))
            if ratio is None and fp_apps is not None and offers and offers > 0:
                ratio = round(fp_apps / offers, 2)

            appeals_l = parse_int(row.get("appeals_lodged"))
            appeals_s = parse_int(row.get("appeals_successful"))

            records.append((urn, entry_year, pan, fp_apps, total_apps, offers, fp_offer_pct, ratio, appeals_l, appeals_s))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO admissions (
                urn, entry_year, pan, first_pref_apps, total_apps, offers_made,
                first_pref_offer_pct, oversubscription_ratio, appeals_lodged, appeals_successful
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, entry_year) DO UPDATE SET
                pan=COALESCE(excluded.pan, admissions.pan),
                first_pref_apps=COALESCE(excluded.first_pref_apps, admissions.first_pref_apps),
                total_apps=COALESCE(excluded.total_apps, admissions.total_apps),
                offers_made=COALESCE(excluded.offers_made, admissions.offers_made),
                first_pref_offer_pct=COALESCE(excluded.first_pref_offer_pct, admissions.first_pref_offer_pct),
                oversubscription_ratio=COALESCE(excluded.oversubscription_ratio, admissions.oversubscription_ratio),
                appeals_lodged=COALESCE(excluded.appeals_lodged, admissions.appeals_lodged),
                appeals_successful=COALESCE(excluded.appeals_successful, admissions.appeals_successful);
            """,
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('admissions', 'Secondary Applications & Offers (DfE EES)', ?, ?, 'https://explore-education-statistics.service.gov.uk/find-statistics/primary-and-secondary-school-applications-and-offers/2026-27')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"{entry_year} Entry Applications & Offers", now_iso),
        )
        record_etl_run(conn, source_key, "success", release_id=str(entry_year), file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_ks5_csv(
    csv_path: Path,
    academic_year: str = "2025/26",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE 16-to-18 (A-Level & Applied General) institution-level CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"ks5_{academic_year}"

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

            cohort = parse_int(row.get("a_level_cohort") or row.get("TALLPPE_ALEV_1618") or row.get("cohort_size"))
            aps = parse_float(row.get("aps_per_entry_alevel") or row.get("TALLPPE_ALEV_1618_APS") or row.get("alevel_aps"))
            grade = (row.get("aps_per_entry_grade_alevel") or row.get("TALLPPEGRD_ALEV_1618") or row.get("alevel_avg_grade") or "").strip() or None
            aab = parse_float(row.get("aab_percent") or row.get("TALLPUP_AAB_1618") or row.get("aab_facilitating_pct"))
            va = parse_float(row.get("alevel_value_added") or row.get("VA_ALEV_1618") or row.get("academic_va"))
            applied_aps = parse_float(row.get("aps_per_entry_appgen") or row.get("applied_general_aps"))

            if aps is None and applied_aps is None:
                continue

            records.append((urn, academic_year, cohort, aps, grade, aab, va, applied_aps))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO ks5_performance (
                urn, academic_year, cohort_size, alevel_aps, alevel_avg_grade,
                aab_facilitating_pct, academic_va, applied_general_aps
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                cohort_size=excluded.cohort_size,
                alevel_aps=excluded.alevel_aps,
                alevel_avg_grade=excluded.alevel_avg_grade,
                aab_facilitating_pct=excluded.aab_facilitating_pct,
                academic_va=excluded.academic_va,
                applied_general_aps=excluded.applied_general_aps;
            """,
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('ks5', '16 to 18 Results & Destinations (DfE EES)', ?, ?, 'https://explore-education-statistics.service.gov.uk/data-catalogue')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"16–18 A-Level {academic_year}", now_iso),
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_destinations_csv(
    csv_path: Path,
    stage: str = "ks4",
    academic_year: str = "2024/25",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE KS4 or KS5 institution-level destination measures CSV."""
    if stage not in {"ks4", "ks5"}:
        raise ValueError("stage must be 'ks4' or 'ks5'")

    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"destinations_{stage}_{academic_year}"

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
            # Skip subgroup rows when institution breakdown file includes characteristic slices
            breakdown = (row.get("characteristic_group") or row.get("breakdown") or "Total").strip().lower()
            if breakdown not in {"", "total", "all pupils", "all students"}:
                continue

            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            sustained = parse_float(row.get("overall") or row.get("sustained_overall_pct") or row.get("ALL_DEST"))
            edu = parse_float(row.get("education") or row.get("education_pct") or row.get("EDUC"))
            appren = parse_float(row.get("appren") or row.get("apprenticeship_pct") or row.get("APPREN"))
            emp = parse_float(row.get("all_work") or row.get("employment_pct") or row.get("EMP"))
            he = parse_float(row.get("he") or row.get("he_pct") or row.get("HE_ALL"))
            rg = parse_float(row.get("russell") or row.get("russell_group_pct") or row.get("HE_RUSSELL"))
            ox = parse_float(row.get("oxbridge") or row.get("oxbridge_pct") or row.get("HE_OXBRIDGE"))

            records.append((urn, academic_year, stage, sustained, edu, appren, emp, he, rg, ox))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO destinations (
                urn, academic_year, stage, sustained_overall_pct, education_pct,
                apprenticeship_pct, employment_pct, he_pct, russell_group_pct, oxbridge_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year, stage) DO UPDATE SET
                sustained_overall_pct=excluded.sustained_overall_pct,
                education_pct=excluded.education_pct,
                apprenticeship_pct=excluded.apprenticeship_pct,
                employment_pct=excluded.employment_pct,
                he_pct=excluded.he_pct,
                russell_group_pct=excluded.russell_group_pct,
                oxbridge_pct=excluded.oxbridge_pct;
            """,
            records,
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}
