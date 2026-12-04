"""Unified CLI orchestrator for SchoolLens England ETL pipeline.

Usage:
  # Build local dev database with realistic starter dataset
  python3 etl/run_pipeline.py --mode seed

  # Ingest real downloaded UK Government CSV files and recompute rankings
  python3 etl/run_pipeline.py --mode csv \
    --gias-csv ./raw/edubasealldata.csv \
    --links-csv ./raw/links_edubasealldata.csv \
    --ks4-csv ./raw/ks4_institution_2025_26.csv \
    --ofsted-csv ./raw/ofsted_mi_latest.csv \
    --emit-changed ./data/changed_urns.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Set

from common import DEFAULT_DB_PATH
from compute_scores import compute_all_scores
from ingest_ees_ofsted import ingest_ks4_csv, ingest_ofsted_csv
from ingest_gias import ingest_gias_csv
from seed_england_dataset import seed_database


def main() -> None:
    parser = argparse.ArgumentParser(description="SchoolLens England ETL Pipeline")
    parser.add_argument("--mode", choices=["seed", "csv", "score-only"], default="seed")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--gias-csv", type=Path)
    parser.add_argument("--links-csv", type=Path)
    parser.add_argument("--ks4-csv", type=Path)
    parser.add_argument("--ks4-year", default="2025/26")
    parser.add_argument("--ks4-stage", choices=["provisional", "revised"], default="provisional")
    parser.add_argument("--ofsted-csv", type=Path)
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

    changed_urns: Set[str] = set()
    any_updated = False

    if args.gias_csv:
        res = ingest_gias_csv(args.gias_csv, args.links_csv, args.db, force=args.force)
        print(f"[GIAS] {res['status']} (rows={res.get('rows', 0)}, changed={len(res['changed_urns'])})")
        if res["status"] == "success":
            any_updated = True
            changed_urns.update(res["changed_urns"])

    if args.ks4_csv:
        res = ingest_ks4_csv(args.ks4_csv, args.ks4_year, args.ks4_stage, args.db, force=args.force)
        print(f"[KS4] {res['status']} (rows={res.get('rows', 0)}, changed={len(res['changed_urns'])})")
        if res["status"] == "success":
            any_updated = True
            changed_urns.update(res["changed_urns"])

    if args.ofsted_csv:
        res = ingest_ofsted_csv(args.ofsted_csv, args.db, force=args.force)
        print(f"[OFSTED] {res['status']} (rows={res.get('rows', 0)}, changed={len(res['changed_urns'])})")
        if res["status"] == "success":
            any_updated = True
            changed_urns.update(res["changed_urns"])

    if any_updated:
        count = compute_all_scores(args.db)
        print(f"[SCORES] Recomputed percentiles & similar peers for {count} schools.")

    if args.emit_changed:
        args.emit_changed.parent.mkdir(parents=True, exist_ok=True)
        args.emit_changed.write_text(json.dumps(sorted(changed_urns), indent=2), encoding="utf-8")
        print(f"[CDN] Wrote {len(changed_urns)} changed URNs -> {args.emit_changed}")


if __name__ == "__main__":
    main()
