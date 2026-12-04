"""ONS Postcode Directory (ONSPD) Streaming Importer for England.

Streams the official ONS Postcode Directory CSV in chunks, retains active England
postcodes (`ctry = E92000001`), computes outcode centroids (e.g., CR0, M1, LS8),
and loads them into SQLite for <1ms offline radius lookup with zero API costs.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path
from typing import Dict, List

from common import (
    DEFAULT_DB_PATH,
    check_already_ingested,
    init_db,
    normalize_postcode,
    parse_float,
    record_etl_run,
    sha256_file,
)

ENGLAND_COUNTRY_CODE = "E92000001"


def ingest_onspd_csv(
    csv_path: Path,
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
    outcodes_only: bool = False,
) -> Dict[str, object]:
    """Stream ONSPD CSV into `postcodes` table.

    Pass `outcodes_only=True` for an ultra-compact (~150 KB) outcode-only table,
    or `outcodes_only=False` for full ~1.4M England postcode precision (~55 MB).
    """
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    source_key = "onspd_outcodes" if outcodes_only else "onspd_full"

    if not force and check_already_ingested(conn, source_key, file_hash):
        record_etl_run(conn, source_key, "no_change", file_hash=file_hash)
        conn.commit()
        conn.close()
        return {"status": "no_change", "rows": 0}

    outcode_acc: Dict[str, List[float]] = defaultdict(lambda: [0.0, 0.0, 0.0])  # lat_sum, lng_sum, count
    batch: List[tuple] = []
    total_rows = 0

    with conn:
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                # Skip terminated postcodes or non-England countries if columns present
                doterm = (row.get("doterm") or "").strip()
                if doterm:
                    continue
                ctry = (row.get("ctry") or ENGLAND_COUNTRY_CODE).strip()
                if ctry != ENGLAND_COUNTRY_CODE:
                    continue

                raw_pc = (row.get("pcds") or row.get("pcd") or row.get("postcode") or "").strip().upper()
                lat = parse_float(row.get("lat"))
                lng = parse_float(row.get("long") or row.get("lng"))
                if not raw_pc or lat is None or lng is None or lat == 99.999999:
                    continue

                outcode = raw_pc.split()[0] if " " in raw_pc else raw_pc[:-3]
                if outcode:
                    acc = outcode_acc[outcode]
                    acc[0] += lat
                    acc[1] += lng
                    acc[2] += 1.0

                if not outcodes_only:
                    la = (row.get("oslaua") or row.get("la_name") or "").strip() or None
                    batch.append((normalize_postcode(raw_pc), raw_pc, round(lat, 6), round(lng, 6), la))
                    total_rows += 1
                    if len(batch) >= 25000:
                        conn.executemany(
                            """
                            INSERT INTO postcodes (postcode_norm, postcode, lat, lng, la_name)
                            VALUES (?, ?, ?, ?, ?)
                            ON CONFLICT(postcode_norm) DO UPDATE SET lat=excluded.lat, lng=excluded.lng;
                            """,
                            batch,
                        )
                        batch.clear()

        if batch:
            conn.executemany(
                """
                INSERT INTO postcodes (postcode_norm, postcode, lat, lng, la_name)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(postcode_norm) DO UPDATE SET lat=excluded.lat, lng=excluded.lng;
                """,
                batch,
            )

        outcode_rows = [
            (oc, oc, round(acc[0] / acc[2], 6), round(acc[1] / acc[2], 6), None)
            for oc, acc in outcode_acc.items()
            if acc[2] > 0
        ]
        if outcode_rows:
            conn.executemany(
                """
                INSERT INTO postcodes (postcode_norm, postcode, lat, lng, la_name)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(postcode_norm) DO UPDATE SET lat=excluded.lat, lng=excluded.lng;
                """,
                outcode_rows,
            )

        total_written = total_rows + len(outcode_rows)
        record_etl_run(conn, source_key, "success", file_hash=file_hash, rows_processed=total_written, rows_changed=total_written)

    conn.close()
    return {"status": "success", "rows": total_written, "outcodes": len(outcode_rows)}
