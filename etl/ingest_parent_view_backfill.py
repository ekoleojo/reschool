"""Phase A2 — Multi-Release Ofsted Parent View Backfill & 8-Theme Normaliser.

Ingests official GOV.UK Ofsted Parent View Management Information ODS releases
(Sept 2023, Sept 2024, Sept 2025, and Sept 2026) under Open Government Licence v3.0.

Why multi-release?
Ofsted revised the Parent View questionnaire in November 2025, so post-March 2026
releases only include schools with >=10 submissions since November 2025 (~992
secondaries). Combining the 2023–2026 September releases expands coverage to ~3,359
England schools (86.6% of state secondaries) while stamping every school with its
exact verified `snapshot_date`.

All 8 official themes are normalised cleanly across both survey versions:
1. recommend_pct        — Would recommend school (Yes %)
2. happy_safe_pct       — Avg of Child is happy & Child feels safe (SA+A %)
3. behaviour_good_pct   — Pupils are well behaved (SA+A %)
4. bullying_handled_pct — Bullying dealt with effectively (normalised excluding N/A)
5. send_support_pct     — SEND support to succeed (SA+A %; NULL if suppressed/0 total)
6. communication_pct    — Communicates well / lets me know how child is doing (SA+A %)
7. concerns_handled_pct — Concerns dealt with properly (normalised excluding N/A)
8. learning_support_pct — Right support to learn well / high expectations & does well (SA+A %)
"""

from __future__ import annotations

import argparse
import os
import re
import sqlite3
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import DEFAULT_DB_PATH, record_etl_run  # noqa: E402
from compute_scores import compute_all_scores  # noqa: E402

GOV_UK_PV_URL = (
    "https://www.gov.uk/government/statistical-data-sets/"
    "ofsted-parent-view-management-information"
)

NS = {
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}
REP_ATTR = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}number-columns-repeated"

NEW_PV_COLUMNS = [
    ("behaviour_good_pct", "REAL"),
    ("communication_pct", "REAL"),
    ("concerns_handled_pct", "REAL"),
    ("learning_support_pct", "REAL"),
]


def _pf(s: str) -> Optional[float]:
    if not s:
        return None
    s = s.strip().replace("%", "")
    if not s or s.startswith("[") or s.lower() in ("n/a", "na", "supp", "c", "x", "z", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _pi(s: str) -> Optional[int]:
    v = _pf(s)
    return int(round(v)) if v is not None else None


def _expand_row(row_el: ET.Element, max_cols: int = 85) -> List[str]:
    out: List[str] = []
    for c in row_el.findall("table:table-cell", NS):
        rep = int(c.attrib.get(REP_ATTR, "1"))
        txt = " ".join("".join(p.itertext()).strip() for p in c.findall("text:p", NS)).strip()
        if len(out) + rep > max_cols:
            rep = max(0, max_cols - len(out))
        out.extend([txt] * rep)
        if len(out) >= max_cols:
            break
    return out


def _sum_pos(
    a: Optional[float],
    b: Optional[float],
    all_vals: Optional[Sequence[Optional[float]]] = None,
) -> Optional[float]:
    if a is None or b is None:
        return None
    if all_vals is not None:
        tot = sum(x for x in all_vals if x is not None)
        if tot <= 0:
            return None
    return round(min(100.0, a + b), 1)


def _norm_applicable(
    sa: Optional[float],
    a: Optional[float],
    rest: Sequence[Optional[float]],
) -> Optional[float]:
    if sa is None or a is None:
        return None
    vals = [sa, a] + [x for x in rest if x is not None]
    denom = sum(vals)
    if denom < 10:
        return None
    return round(min(100.0, 100.0 * (sa + a) / denom), 1)


def ensure_parent_view_columns(conn: sqlite3.Connection) -> None:
    existing = {r[1] for r in conn.execute("PRAGMA table_info(parent_view)").fetchall()}
    with conn:
        for col, col_type in NEW_PV_COLUMNS:
            if col not in existing:
                conn.execute(f"ALTER TABLE parent_view ADD COLUMN {col} {col_type};")


def discover_and_download_ods(cache_dir: Path) -> List[Tuple[str, Path, bool]]:
    """Locate official Sept 2023–2026 ODS releases (using local cache if present)."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    expected = [
        ("2023-09", False),
        ("2024-09", False),
        ("2025-09", False),
        ("2026-09", True),
    ]
    if all((cache_dir / f"pv_{snap}.ods").exists() for snap, _ in expected):
        return [(snap, cache_dir / f"pv_{snap}.ods", is_new) for snap, is_new in expected]

    req = urllib.request.Request(
        GOV_UK_PV_URL,
        headers={"User-Agent": "ReSchool-England-ETL/1.0 (+https://reschool.uk)"},
    )
    html = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", errors="ignore")
    links = list(
        dict.fromkeys(
            re.findall(r'href="(https://assets\.publishing\.service\.gov\.uk/[^"]+\.ods)"', html)
        )
    )

    url_map: Dict[str, str] = {}
    for u in links:
        low = u.lower()
        if "2026" in low and "sep" in low and "2026-09" not in url_map:
            url_map["2026-09"] = u
        elif "2025" in low and "sep" in low and "2025-09" not in url_map:
            url_map["2025-09"] = u
        elif "2024" in low and "sep" in low and "2024-09" not in url_map:
            url_map["2024-09"] = u
        elif "2023" in low and "sep" in low and "2023-09" not in url_map:
            url_map["2023-09"] = u

    results: List[Tuple[str, Path, bool]] = []
    for snap, is_new in expected:
        dest = cache_dir / f"pv_{snap}.ods"
        if not dest.exists():
            url = url_map.get(snap)
            if not url:
                continue
            r = urllib.request.Request(
                url,
                headers={"User-Agent": "ReSchool-England-ETL/1.0 (+https://reschool.uk)"},
            )
            with urllib.request.urlopen(r, timeout=45) as resp, open(dest, "wb") as f:
                f.write(resp.read())
        results.append((snap, dest, is_new))
    return results


def parse_parent_view_ods(
    ods_path: Path,
    snapshot_date: str,
    known_urns: set[str],
    is_new_2026: bool,
) -> List[tuple]:
    rows_out: List[tuple] = []
    with zipfile.ZipFile(ods_path) as zf, zf.open("content.xml") as f:
        tree = ET.parse(f)
        for t in tree.findall(".//table:table", NS):
            if t.attrib.get("{urn:oasis:names:tc:opendocument:xmlns:table:1.0}name") != "Table_3":
                continue
            for row_el in t.findall("table:table-row", NS)[3:]:
                cols = _expand_row(row_el, 80)
                if len(cols) < 67:
                    continue
                urn = cols[0].strip()
                if urn not in known_urns:
                    continue
                subs = _pi(cols[5])
                if not subs or subs < 10:
                    continue

                if is_new_2026:
                    q1 = _sum_pos(_pf(cols[7]), _pf(cols[8]))
                    q2 = _sum_pos(_pf(cols[13]), _pf(cols[14]))
                    happy_safe = (
                        round((q1 + q2) / 2.0, 1)
                        if (q1 is not None and q2 is not None)
                        else (q1 if q1 is not None else q2)
                    )
                    behav = _sum_pos(_pf(cols[19]), _pf(cols[20]))
                    bully = _sum_pos(
                        _pf(cols[27]), _pf(cols[28]), [_pf(cols[i]) for i in range(27, 33)]
                    )
                    send = _sum_pos(
                        _pf(cols[35]), _pf(cols[36]), [_pf(cols[i]) for i in range(35, 41)]
                    )
                    comm = _sum_pos(_pf(cols[41]), _pf(cols[42]))
                    concerns = _norm_applicable(
                        _pf(cols[47]), _pf(cols[48]), [_pf(cols[i]) for i in range(49, 53)]
                    )
                    learn = _sum_pos(_pf(cols[60]), _pf(cols[61]))
                    rec = _pf(cols[66])
                else:
                    if len(cols) < 77:
                        continue
                    q1 = _sum_pos(_pf(cols[7]), _pf(cols[8]))
                    q2 = _sum_pos(_pf(cols[12]), _pf(cols[13]))
                    happy_safe = (
                        round((q1 + q2) / 2.0, 1)
                        if (q1 is not None and q2 is not None)
                        else (q1 if q1 is not None else q2)
                    )
                    behav = _sum_pos(_pf(cols[17]), _pf(cols[18]))
                    bully = _norm_applicable(
                        _pf(cols[22]), _pf(cols[23]), [_pf(cols[24]), _pf(cols[25]), _pf(cols[26])]
                    )
                    send = _sum_pos(
                        _pf(cols[41]), _pf(cols[42]), [_pf(cols[i]) for i in range(41, 46)]
                    )
                    comm = _sum_pos(_pf(cols[56]), _pf(cols[57]))
                    concerns = _norm_applicable(
                        _pf(cols[33]), _pf(cols[34]), [_pf(cols[35]), _pf(cols[36]), _pf(cols[37])]
                    )
                    q8 = _sum_pos(_pf(cols[46]), _pf(cols[47]))
                    q9 = _sum_pos(_pf(cols[51]), _pf(cols[52]))
                    learn = (
                        round((q8 + q9) / 2.0, 1)
                        if (q8 is not None and q9 is not None)
                        else (q8 if q8 is not None else q9)
                    )
                    rec = _pf(cols[76])

                rows_out.append(
                    (
                        urn,
                        snapshot_date,
                        subs,
                        rec,
                        happy_safe,
                        bully,
                        send,
                        behav,
                        comm,
                        concerns,
                        learn,
                    )
                )
    return rows_out


def run_backfill(db_path: Path, cache_dir: Path, recompute: bool = True) -> None:
    t0 = time.time()
    conn = sqlite3.connect(str(db_path))
    ensure_parent_view_columns(conn)
    known_urns = {
        r[0] for r in conn.execute("SELECT urn FROM schools WHERE status = 'Open'").fetchall()
    }

    releases = discover_and_download_ods(cache_dir)
    total_rows = 0
    for snap, path, is_new in releases:
        t1 = time.time()
        rows = parse_parent_view_ods(path, snap, known_urns, is_new)
        with conn:
            conn.executemany(
                """
                INSERT INTO parent_view (
                    urn, snapshot_date, responses, recommend_pct, happy_safe_pct,
                    bullying_handled_pct, send_support_pct,
                    behaviour_good_pct, communication_pct, concerns_handled_pct, learning_support_pct
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(urn, snapshot_date) DO UPDATE SET
                    responses=excluded.responses,
                    recommend_pct=excluded.recommend_pct,
                    happy_safe_pct=excluded.happy_safe_pct,
                    bullying_handled_pct=excluded.bullying_handled_pct,
                    send_support_pct=excluded.send_support_pct,
                    behaviour_good_pct=excluded.behaviour_good_pct,
                    communication_pct=excluded.communication_pct,
                    concerns_handled_pct=excluded.concerns_handled_pct,
                    learning_support_pct=excluded.learning_support_pct;
                """,
                rows,
            )
        total_rows += len(rows)
        print(f"  [{snap}] Upserted {len(rows)} schools in {time.time() - t1:.1f}s")

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with conn:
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
            (
                "parent_view",
                "Ofsted Parent View MI (8 Official Themes)",
                "Sept 2023 – Sept 2026 (Latest per school)",
                now_iso,
                GOV_UK_PV_URL,
            ),
        )
        record_etl_run(
            conn,
            "parent_view_backfill",
            "success",
            release_id="2023-09..2026-09",
            rows_processed=total_rows,
            rows_changed=total_rows,
        )

    unique_cnt = conn.execute(
        "SELECT COUNT(DISTINCT urn) FROM parent_view WHERE responses >= 10"
    ).fetchone()[0]
    conn.close()
    print(f"Parent View backfill complete: {total_rows} snapshot rows across {unique_cnt} unique schools in {time.time() - t0:.1f}s")

    if recompute:
        print("Recomputing Pillar 1–6 scores across all schools...")
        compute_all_scores(db_path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Backfill 2023-2026 Ofsted Parent View (8 themes)")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--cache-dir", type=Path, default=Path("/tmp/pv_phase_a2"))
    parser.add_argument("--no-recompute", action="store_true")
    args = parser.parse_args()
    run_backfill(args.db, args.cache_dir, recompute=not args.no_recompute)
