"""Shared utilities for SchoolLens England ETL pipeline.

Handles SQLite initialization, DfE suppression code parsing, OSGB36 Easting/Northing
to WGS84 lat/lng conversion, SHA-256 change detection, and FTS5/R-Tree index rebuilds.
"""

from __future__ import annotations

import hashlib
import math
import re
import sqlite3
from pathlib import Path
from typing import Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "db" / "schema.sql"
DEFAULT_DB_PATH = ROOT_DIR / "data" / "schools.sqlite"

SUPPRESSION_TOKENS = {
    "", "SUPP", "NE", "NA", "N/A", "NULL", "LOWCOV", "NEW", "CLOSED",
    "NP", "DNS", "SP", "X", "Z", "C", ".", "-", "—", "NOT APPLICABLE",
}


def get_connection(db_path: Path = DEFAULT_DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path = DEFAULT_DB_PATH) -> sqlite3.Connection:
    conn = get_connection(db_path)
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    conn.executescript(schema_sql)
    conn.commit()
    return conn


def parse_float(val: object) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip().replace("%", "").replace(",", "").replace("£", "")
    if s.upper() in SUPPRESSION_TOKENS:
        return None
    try:
        num = float(s)
        return None if math.isnan(num) or math.isinf(num) else num
    except ValueError:
        return None


def parse_int(val: object) -> Optional[int]:
    f = parse_float(val)
    return int(round(f)) if f is not None else None


def slugify(name: str, urn: str) -> str:
    clean = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    clean = re.sub(r"-{2,}", "-", clean)[:64].strip("-")
    return f"{urn}-{clean}" if clean else str(urn)


def normalize_postcode(pc: str) -> str:
    return re.sub(r"\s+", "", (pc or "").upper())


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def check_already_ingested(conn: sqlite3.Connection, source: str, file_hash: str) -> bool:
    row = conn.execute(
        """
        SELECT 1 FROM etl_runs
        WHERE source = ? AND file_sha256 = ? AND status = 'success'
        LIMIT 1
        """,
        (source, file_hash),
    ).fetchone()
    return row is not None


def record_etl_run(
    conn: sqlite3.Connection,
    source: str,
    status: str,
    release_id: Optional[str] = None,
    file_hash: Optional[str] = None,
    rows_processed: int = 0,
    rows_changed: int = 0,
    notes: Optional[str] = None,
) -> None:
    conn.execute(
        """
        INSERT INTO etl_runs (source, release_id, file_sha256, status, rows_processed, rows_changed, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (source, release_id, file_hash, status, rows_processed, rows_changed, notes),
    )


def osgb36_to_wgs84(easting: float, northing: float) -> tuple[float, float]:
    """Convert UK National Grid OSGB36 (Easting, Northing) to WGS84 (lat, lng).

    Accurate to ~5m across England without requiring pyproj/GDAL binaries.
    """
    a, b = 6377563.396, 6356256.909
    f0 = 0.9996012717
    lat0, lon0 = math.radians(49.0), math.radians(-2.0)
    n0, e0 = -100000.0, 400000.0
    e2 = 1.0 - (b * b) / (a * a)
    n = (a - b) / (a + b)
    n2, n3 = n * n, n * n * n

    lat, m = lat0, 0.0
    while True:
        lat = (northing - n0 - m) / (a * f0) + lat
        ma = (1 + n + (5 / 4) * n2 + (5 / 4) * n3) * (lat - lat0)
        mb = (3 * n + 3 * n2 + (21 / 8) * n3) * math.sin(lat - lat0) * math.cos(lat + lat0)
        mc = ((15 / 8) * n2 + (15 / 8) * n3) * math.sin(2 * (lat - lat0)) * math.cos(2 * (lat + lat0))
        md = (35 / 24) * n3 * math.sin(3 * (lat - lat0)) * math.cos(3 * (lat + lat0))
        m = b * f0 * (ma - mb + mc - md)
        if abs(northing - n0 - m) < 0.00001:
            break

    sin_lat, cos_lat = math.sin(lat), math.cos(lat)
    nu = a * f0 / math.sqrt(1 - e2 * sin_lat * sin_lat)
    rho = a * f0 * (1 - e2) / ((1 - e2 * sin_lat * sin_lat) ** 1.5)
    eta2 = nu / rho - 1
    tan_lat = math.tan(lat)
    tan2, tan4, tan6 = tan_lat ** 2, tan_lat ** 4, tan_lat ** 6
    sec_lat = 1.0 / cos_lat
    nu3, nu5, nu7 = nu ** 3, nu ** 5, nu ** 7

    vii = tan_lat / (2 * rho * nu)
    viii = tan_lat / (24 * rho * nu3) * (5 + 3 * tan2 + eta2 - 9 * tan2 * eta2)
    ix = tan_lat / (720 * rho * nu5) * (61 + 90 * tan2 + 45 * tan4)
    x = sec_lat / nu
    xi = sec_lat / (6 * nu3) * (nu / rho + 2 * tan2)
    xii = sec_lat / (120 * nu5) * (5 + 28 * tan2 + 24 * tan4)
    xiia = sec_lat / (5040 * nu7) * (61 + 662 * tan2 + 1320 * tan4 + 720 * tan6)

    de = easting - e0
    lat_osgb = lat - vii * de ** 2 + viii * de ** 4 - ix * de ** 6
    lon_osgb = lon0 + x * de - xi * de ** 3 + xii * de ** 5 - xiia * de ** 7

    # Helmert transform OSGB36 -> WGS84
    sin_phi, cos_phi = math.sin(lat_osgb), math.cos(lat_osgb)
    sin_lam, cos_lam = math.sin(lon_osgb), math.cos(lon_osgb)
    v = a / math.sqrt(1 - e2 * sin_phi * sin_phi)
    x1 = v * cos_phi * cos_lam
    y1 = v * cos_phi * sin_lam
    z1 = (1 - e2) * v * sin_phi

    tx, ty, tz = 446.448, -125.157, 542.060
    s = -20.4894e-6
    rx = math.radians(0.1502 / 3600)
    ry = math.radians(0.2470 / 3600)
    rz = math.radians(0.8421 / 3600)

    x2 = tx + (1 + s) * x1 - rz * y1 + ry * z1
    y2 = ty + rz * x1 + (1 + s) * y1 - rx * z1
    z2 = tz - ry * x1 + rx * y1 + (1 + s) * z1

    a_w, b_w = 6378137.0, 6356752.3141
    e2_w = 1.0 - (b_w * b_w) / (a_w * a_w)
    p = math.hypot(x2, y2)
    phi = math.atan2(z2, p * (1 - e2_w))
    for _ in range(6):
        v_w = a_w / math.sqrt(1 - e2_w * math.sin(phi) ** 2)
        phi = math.atan2(z2 + e2_w * v_w * math.sin(phi), p)
    lam = math.atan2(y2, x2)

    return round(math.degrees(phi), 6), round(math.degrees(lam), 6)


def rebuild_search_indexes(conn: sqlite3.Connection) -> None:
    """Atomically rebuild FTS5 and R-Tree spatial indexes from the schools table."""
    conn.execute("DELETE FROM schools_fts;")
    conn.execute(
        """
        INSERT INTO schools_fts (urn, name, la_name, town, postcode, trust_name)
        SELECT urn, name, la_name, COALESCE(town, ''), postcode, COALESCE(trust_name, '')
        FROM schools
        WHERE status = 'Open';
        """
    )

    conn.execute("DELETE FROM schools_rtree;")
    rows = conn.execute(
        "SELECT urn, lat, lng FROM schools WHERE status = 'Open' AND lat IS NOT NULL AND lng IS NOT NULL;"
    ).fetchall()
    rtree_rows = []
    for r in rows:
        try:
            urn_int = int(r["urn"])
        except ValueError:
            continue
        rtree_rows.append((urn_int, r["lat"], r["lat"], r["lng"], r["lng"]))

    conn.executemany(
        "INSERT INTO schools_rtree (urn_int, min_lat, max_lat, min_lng, max_lng) VALUES (?, ?, ?, ?, ?);",
        rtree_rows,
    )
    conn.commit()
