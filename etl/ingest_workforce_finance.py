"""DfE School Workforce Census & FBIT Financial Benchmarking (CFR + AAR) Ingestors.

Powers Teacher Mode recruitment due diligence: pupil-to-teacher ratio, mean gross
teacher salary, regional pay band, teacher sickness, supply spend per pupil, and
revenue reserves (surplus/deficit).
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

INNER_LONDON_LAS = {
    "Camden", "City of London", "Greenwich", "Hackney", "Hammersmith and Fulham",
    "Islington", "Kensington and Chelsea", "Lambeth", "Lewisham", "Newham",
    "Southwark", "Tower Hamlets", "Wandsworth", "Westminster", "Haringey",
}


def _infer_pay_band(la_name: str, region: str) -> str:
    if la_name in INNER_LONDON_LAS:
        return "Inner London"
    if region == "London":
        return "Outer London"
    if la_name in {"Surrey", "Hertfordshire", "Buckinghamshire", "Berkshire", "Essex", "Kent"}:
        return "Fringe / South East"
    return "Rest of England"


def ingest_workforce_csv(
    csv_path: Path,
    academic_year: str = "2025",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE School Workforce in England school-level CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"workforce_{academic_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=academic_year, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    school_geo = {
        r["urn"]: (r["la_name"], r["region"])
        for r in conn.execute("SELECT urn, la_name, region FROM schools;").fetchall()
    }

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("school_urn") or row.get("URN") or "").strip()
            if not urn:
                continue

            ptr = parse_float(row.get("pupil_to_qual_unqual_teacher_ratio") or row.get("pupil_teacher_ratio") or row.get("PTR"))
            t_fte = parse_float(row.get("fte_all_teachers") or row.get("teacher_fte"))
            ta_fte = parse_float(row.get("fte_teaching_assistants") or row.get("ta_fte"))
            salary = parse_int(row.get("mean_gross_fte_salary_of_all_teachers") or row.get("mean_teacher_salary"))
            qts = parse_float(row.get("pct_teachers_with_qts") or row.get("qts_pct"))
            sick = parse_float(row.get("avg_days_taken_all_teachers") or row.get("avg_sick_days"))
            turnover = parse_float(row.get("turnover_pct"))
            vacancies = parse_int(row.get("live_vacancies_count")) or 0

            la_name, region = school_geo.get(urn, ("", "England"))
            pay_band = (row.get("regional_pay_band") or "").strip() or _infer_pay_band(la_name, region)

            records.append((urn, academic_year, ptr, t_fte, ta_fte, salary, pay_band, qts, sick, turnover, vacancies))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO workforce (
                urn, academic_year, pupil_teacher_ratio, teacher_fte, ta_fte,
                mean_teacher_salary, regional_pay_band, qts_pct, avg_sick_days,
                turnover_pct, live_vacancies_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, academic_year) DO UPDATE SET
                pupil_teacher_ratio=COALESCE(excluded.pupil_teacher_ratio, workforce.pupil_teacher_ratio),
                teacher_fte=COALESCE(excluded.teacher_fte, workforce.teacher_fte),
                ta_fte=COALESCE(excluded.ta_fte, workforce.ta_fte),
                mean_teacher_salary=COALESCE(excluded.mean_teacher_salary, workforce.mean_teacher_salary),
                regional_pay_band=excluded.regional_pay_band,
                qts_pct=COALESCE(excluded.qts_pct, workforce.qts_pct),
                avg_sick_days=COALESCE(excluded.avg_sick_days, workforce.avg_sick_days),
                turnover_pct=COALESCE(excluded.turnover_pct, workforce.turnover_pct),
                live_vacancies_count=excluded.live_vacancies_count;
            """,
            records,
        )
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('workforce', 'School Workforce & FBIT Finance (DfE)', ?, ?, 'https://financial-benchmarking-and-insights-tool.education.gov.uk/')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"Workforce {academic_year}", now_iso),
        )
        record_etl_run(conn, source_key, "success", release_id=academic_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}


def ingest_finance_csv(
    csv_path: Path,
    financial_year: str = "2024/25",
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    """Ingest DfE Financial Benchmarking (FBIT) CFR (Maintained) or AAR (Academy) CSV."""
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = f"finance_{financial_year}"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", release_id=financial_year, file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    records: List[tuple] = []
    changed_urns: List[str] = []

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("URN") or row.get("urn") or "").strip()
            if not urn:
                continue

            pupils = parse_float(row.get("Number of pupils (FTE)") or row.get("No Pupils") or row.get("pupils_fte")) or 0.0
            total_inc = parse_float(row.get("Total Income") or row.get("total_income"))
            total_exp = parse_float(row.get("Total Expenditure") or row.get("total_expenditure"))
            teaching_spend = parse_float(row.get("E01: Teaching staff") or row.get("Teaching staff") or row.get("teaching_staff_spend"))
            supply_spend = parse_float(row.get("E02: Supply teaching staff") or row.get("E26: Agency supply teaching staff") or row.get("Supply staff") or row.get("supply_staff_spend"))

            inc_pp = parse_int(row.get("income_per_pupil"))
            if inc_pp is None and total_inc is not None and pupils > 0:
                inc_pp = int(round(total_inc / pupils))

            exp_pp = parse_int(row.get("expenditure_per_pupil"))
            if exp_pp is None and total_exp is not None and pupils > 0:
                exp_pp = int(round(total_exp / pupils))

            t_pct = parse_float(row.get("teaching_spend_pct"))
            if t_pct is None and teaching_spend is not None and total_exp and total_exp > 0:
                t_pct = round((teaching_spend / total_exp) * 100.0, 1)

            sup_pp = parse_int(row.get("supply_spend_per_pupil"))
            if sup_pp is None and supply_spend is not None and pupils > 0:
                sup_pp = int(round(supply_spend / pupils))

            in_year_bal = parse_int(row.get("In-year balance") or row.get("in_year_balance_gbp"))
            if in_year_bal is None and total_inc is not None and total_exp is not None:
                in_year_bal = int(round(total_inc - total_exp))

            reserve = parse_int(row.get("Revenue reserve") or row.get("B01 + B02") or row.get("revenue_reserve_gbp"))

            records.append((urn, financial_year, inc_pp, exp_pp, t_pct, sup_pp, in_year_bal, reserve))
            changed_urns.append(urn)

    with conn:
        conn.executemany(
            """
            INSERT INTO finance (
                urn, financial_year, income_per_pupil, expenditure_per_pupil,
                teaching_spend_pct, supply_spend_per_pupil, in_year_balance_gbp, revenue_reserve_gbp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(urn, financial_year) DO UPDATE SET
                income_per_pupil=excluded.income_per_pupil,
                expenditure_per_pupil=excluded.expenditure_per_pupil,
                teaching_spend_pct=excluded.teaching_spend_pct,
                supply_spend_per_pupil=excluded.supply_spend_per_pupil,
                in_year_balance_gbp=excluded.in_year_balance_gbp,
                revenue_reserve_gbp=excluded.revenue_reserve_gbp;
            """,
            records,
        )
        record_etl_run(conn, source_key, "success", release_id=financial_year, file_hash=file_hash, rows_processed=len(records), rows_changed=len(changed_urns))

    conn.close()
    return {"status": "success", "rows": len(records), "changed_urns": changed_urns}
