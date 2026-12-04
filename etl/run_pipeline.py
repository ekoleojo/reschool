"""Unified CLI orchestrator for SchoolLens England ETL pipeline (all 10 UK Gov sources).

Usage:
  # 1. Seed starter database for local development
  python3 etl/run_pipeline.py --mode seed

  # 2. Fetch live GIAS daily extract + ingest any downloaded UK Gov CSVs
  python3 etl/run_pipeline.py --mode csv --fetch-gias \
    --ks4-csv ./raw/ks4_2025_26.csv \
    --ks5-csv ./raw/ks5_2025_26.csv \
    --admissions-csv ./raw/admissions_2026.csv \
    --absence-csv ./raw/absence_2024_25.csv \
    --exclusions-csv ./raw/exclusions_2024_25.csv \
    --demographics-csv ./raw/spc_2025_26.csv \
    --ofsted-csv ./raw/ofsted_mi_latest.csv \
    --parent-view-csv ./raw/parent_view.csv \
    --workforce-csv ./raw/workforce_2025.csv \
    --finance-csv ./raw/fbit_cfr_2024_25.csv \
    --onspd-csv ./raw/ONSPD_england.csv \
    --emit-changed ./data/changed_urns.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Set

from common import DEFAULT_DB_PATH, ROOT_DIR
from compute_scores import compute_all_scores
from fetch_sources import fetch_latest_gias
from ingest_admissions_ks5 import (
    ingest_admissions_csv,
    ingest_destinations_csv,
    ingest_ks5_csv,
)
from ingest_climate_demo import (
    ingest_absence_csv,
    ingest_demographics_csv,
    ingest_exclusions_csv,
    ingest_parent_view_csv,
)
from ingest_ees_ofsted import ingest_ks4_csv, ingest_ofsted_csv
from ingest_gias import ingest_gias_csv
from ingest_postcodes import ingest_onspd_csv
from ingest_workforce_finance import ingest_finance_csv, ingest_workforce_csv
from seed_england_dataset import seed_database


def main() -> None:
    parser = argparse.ArgumentParser(description="SchoolLens England Complete ETL Pipeline")
    parser.add_argument("--mode", choices=["seed", "csv", "score-only"], default="seed")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--raw-dir", type=Path, default=ROOT_DIR / "raw")

    # Live fetch option
    parser.add_argument("--fetch-gias", action="store_true", help="Download latest public GIAS daily CSV + links")

    # Individual source CSVs
    parser.add_argument("--gias-csv", type=Path)
    parser.add_argument("--links-csv", type=Path)
    parser.add_argument("--ks4-csv", type=Path)
    parser.add_argument("--ks4-year", default="2025/26")
    parser.add_argument("--ks4-stage", choices=["provisional", "revised"], default="provisional")
    parser.add_argument("--ks5-csv", type=Path)
    parser.add_argument("--ks5-year", default="2025/26")
    parser.add_argument("--destinations-ks4-csv", type=Path)
    parser.add_argument("--destinations-ks5-csv", type=Path)
    parser.add_argument("--destinations-year", default="2024/25")
    parser.add_argument("--admissions-csv", type=Path)
    parser.add_argument("--admissions-year", type=int, default=2026)
    parser.add_argument("--absence-csv", type=Path)
    parser.add_argument("--exclusions-csv", type=Path)
    parser.add_argument("--climate-year", default="2024/25")
    parser.add_argument("--demographics-csv", type=Path)
    parser.add_argument("--demographics-year", default="2025/26")
    parser.add_argument("--ofsted-csv", type=Path)
    parser.add_argument("--parent-view-csv", type=Path)
    parser.add_argument("--parent-view-date", default="2026-10")
    parser.add_argument("--workforce-csv", type=Path)
    parser.add_argument("--workforce-year", default="2025")
    parser.add_argument("--finance-csv", type=Path)
    parser.add_argument("--finance-year", default="2024/25")
    parser.add_argument("--onspd-csv", type=Path)
    parser.add_argument("--onspd-outcodes-only", action="store_true")

    parser.add_argument("--force", action="store_true", help="Ignore SHA-256 no_change shortcut")
    parser.add_argument("--emit-changed", type=Path, help="Write changed URNs JSON for CDN cache purge")
    args = parser.parse_args()

    if args.mode == "seed":
        count = seed_database(args.db)
        print(f"[OK] Seeded & scored {count} schools -> {args.db}")
        return

    if args.mode == "score-only":
        count = compute_all_scores(args.db)
        print(f"[OK] Recomputed scores for {count} schools -> {args.db}")
        return

    gias_csv = args.gias_csv
    links_csv = args.links_csv
    if args.fetch_gias:
        fetched = fetch_latest_gias(args.raw_dir)
        gias_csv = fetched["gias_csv"]
        links_csv = fetched["links_csv"]

    changed_urns: Set[str] = set()
    any_updated = False

    def _track(label: str, res: dict) -> None:
        nonlocal any_updated
        urns = res.get("changed_urns", [])
        print(f"[{label}] {res['status']} (rows={res.get('rows', 0)}, changed={len(urns)})")
        if res["status"] == "success":
            any_updated = True
            changed_urns.update(urns)

    if gias_csv:
        _track("GIAS", ingest_gias_csv(gias_csv, links_csv, args.db, force=args.force))
    if args.ks4_csv:
        _track("KS4", ingest_ks4_csv(args.ks4_csv, args.ks4_year, args.ks4_stage, args.db, force=args.force))
    if args.ks5_csv:
        _track("KS5", ingest_ks5_csv(args.ks5_csv, args.ks5_year, args.db, force=args.force))
    if args.destinations_ks4_csv:
        _track("DEST-KS4", ingest_destinations_csv(args.destinations_ks4_csv, "ks4", args.destinations_year, args.db, force=args.force))
    if args.destinations_ks5_csv:
        _track("DEST-KS5", ingest_destinations_csv(args.destinations_ks5_csv, "ks5", args.destinations_year, args.db, force=args.force))
    if args.admissions_csv:
        _track("ADMISSIONS", ingest_admissions_csv(args.admissions_csv, args.admissions_year, args.db, force=args.force))
    if args.absence_csv:
        _track("ABSENCE", ingest_absence_csv(args.absence_csv, args.climate_year, args.db, force=args.force))
    if args.exclusions_csv:
        _track("EXCLUSIONS", ingest_exclusions_csv(args.exclusions_csv, args.climate_year, args.db, force=args.force))
    if args.demographics_csv:
        _track("DEMOGRAPHICS", ingest_demographics_csv(args.demographics_csv, args.demographics_year, args.db, force=args.force))
    if args.ofsted_csv:
        _track("OFSTED", ingest_ofsted_csv(args.ofsted_csv, args.db, force=args.force))
    if args.parent_view_csv:
        _track("PARENT-VIEW", ingest_parent_view_csv(args.parent_view_csv, args.parent_view_date, args.db, force=args.force))
    if args.workforce_csv:
        _track("WORKFORCE", ingest_workforce_csv(args.workforce_csv, args.workforce_year, args.db, force=args.force))
    if args.finance_csv:
        _track("FINANCE", ingest_finance_csv(args.finance_csv, args.finance_year, args.db, force=args.force))
    if args.onspd_csv:
        res = ingest_onspd_csv(args.onspd_csv, args.db, force=args.force, outcodes_only=args.onspd_outcodes_only)
        print(f"[ONSPD] {res['status']} (rows={res.get('rows', 0)}, outcodes={res.get('outcodes', 0)})")

    if any_updated:
        count = compute_all_scores(args.db)
        print(f"[SCORES] Recomputed 6-pillar percentiles & similar peers for {count} schools.")

    if args.emit_changed:
        args.emit_changed.parent.mkdir(parents=True, exist_ok=True)
        args.emit_changed.write_text(json.dumps(sorted(changed_urns), indent=2), encoding="utf-8")
        print(f"[CDN] Wrote {len(changed_urns)} changed URNs -> {args.emit_changed}")


if __name__ == "__main__":
    main()
