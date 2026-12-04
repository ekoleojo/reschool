"""GIAS (Get Information about Schools) CSV & Predecessor/Successor Lineage Ingestor.

Reads official DfE GIAS daily CSV extracts (`edubasealldata*.csv`) and optional
establishment links CSV (`links_edubasealldata*.csv`), validates row counts,
converts OSGB36 Easting/Northing to WGS84 lat/lng, tracks URN academisation
lineage, and logs meaningful changes to `school_change_events`.
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

from common import (
    DEFAULT_DB_PATH,
    check_already_ingested,
    init_db,
    normalize_postcode,
    osgb36_to_wgs84,
    parse_float,
    parse_int,
    rebuild_search_indexes,
    record_etl_run,
    sha256_file,
    slugify,
)

SECONDARY_PHASES = {"Secondary", "All-through", "Middle deemed secondary", "16 plus"}
INDEPENDENT_GROUPS = {"Independent schools"}


def _clean_url(raw: str) -> Optional[str]:
    u = (raw or "").strip()
    if not u:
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


def ingest_gias_csv(
    csv_path: Path,
    links_csv_path: Optional[Path] = None,
    db_path: Path = DEFAULT_DB_PATH,
    force: bool = False,
) -> Dict[str, object]:
    conn = init_db(db_path)
    file_hash = sha256_file(csv_path)
    if not force and check_already_ingested(conn, "gias", file_hash):
        record_etl_run(conn, "gias", "no_change", file_hash=file_hash, notes="Identical SHA-256")
        conn.commit()
        conn.close()
        return {"status": "no_change", "changed_urns": []}

    parsed_rows: List[tuple] = []
    postcode_rows: Dict[str, tuple] = {}

    with csv_path.open("r", encoding="latin-1", newline="") as f:
        reader = csv.DictReader(f)
        required = {"URN", "EstablishmentName", "PhaseOfEducation (name)", "EstablishmentStatus (name)"}
        missing = required - set(reader.fieldnames or [])
        if missing:
            record_etl_run(conn, "gias", "validation_failed", file_hash=file_hash, notes=f"Missing columns: {missing}")
            conn.commit()
            conn.close()
            raise ValueError(f"GIAS schema drift detected — missing columns: {missing}")

        for row in reader:
            phase = (row.get("PhaseOfEducation (name)") or "").strip()
            age_high = parse_int(row.get("StatutoryHighAge")) or 16
            age_low = parse_int(row.get("StatutoryLowAge")) or 11
            type_group = (row.get("EstablishmentTypeGroup (name)") or "").strip()
            is_indep = type_group in INDEPENDENT_GROUPS

            # Include state secondary/all-through + independent schools covering secondary age (age_high >= 14)
            if not (phase in SECONDARY_PHASES or (is_indep and age_high >= 14)):
                continue

            urn = (row.get("URN") or "").strip()
            name = (row.get("EstablishmentName") or "").strip()
            if not urn or not name:
                continue

            status = (row.get("EstablishmentStatus (name)") or "Open").strip()
            la_code = (row.get("LA (code)") or "").strip()
            estab_num = (row.get("EstablishmentNumber") or "").strip()
            laestab = f"{la_code}/{estab_num}" if la_code and estab_num else None

            easting = parse_float(row.get("Easting"))
            northing = parse_float(row.get("Northing"))
            lat, lng = (None, None)
            if easting and northing:
                lat, lng = osgb36_to_wgs84(easting, northing)

            postcode = (row.get("Postcode") or "").strip().upper()
            la_name = (row.get("LA (name)") or "England").strip()
            if postcode and lat is not None and lng is not None:
                postcode_rows[normalize_postcode(postcode)] = (normalize_postcode(postcode), postcode, lat, lng, la_name)

            inspectorate_raw = (row.get("InspectorateName (name)") or "").strip()
            inspectorate = "ISI" if "ISI" in inspectorate_raw.upper() else "Ofsted"

            has_sixth_form = 1 if (
                (row.get("OfficialSixthForm (name)") or "").strip().lower() == "has a sixth form"
                or age_high >= 18
            ) else 0

            address_parts = [
                (row.get("Street") or "").strip(),
                (row.get("Locality") or "").strip(),
                (row.get("Town") or "").strip(),
            ]
            address = ", ".join(p for p in address_parts if p)

            parsed_rows.append(
                (
                    urn,
                    laestab,
                    (row.get("UKPRN") or "").strip() or None,
                    name,
                    slugify(name, urn),
                    status,
                    phase or ("Independent Secondary" if is_indep else "Secondary"),
                    "independent" if is_indep else "state",
                    (row.get("TypeOfEstablishment (name)") or "Secondary").strip(),
                    (row.get("AdmissionsPolicy (name)") or "Non-selective").strip(),
                    (row.get("Gender (name)") or "Mixed").strip(),
                    age_low,
                    age_high,
                    has_sixth_form,
                    (row.get("ReligiousCharacter (name)") or "").strip() or None,
                    (row.get("Trusts (code)") or "").strip() or None,
                    (row.get("Trusts (name)") or "").strip() or None,
                    _format_head(row),
                    parse_int(row.get("SchoolCapacity")),
                    parse_int(row.get("NumberOfPupils")),
                    _clean_url(row.get("SchoolWebsite") or ""),
                    (row.get("TelephoneNum") or "").strip() or None,
                    address or None,
                    (row.get("Town") or "").strip() or None,
                    la_code or None,
                    la_name,
                    (row.get("GOR (name)") or "England").strip(),
                    postcode,
                    lat,
                    lng,
                    inspectorate,
                    (row.get("OpenDate") or "").strip() or None,
                    (row.get("CloseDate") or "").strip() or None,
                )
            )

    # Validation gate: prevent accidental empty/truncated loads
    existing_count = conn.execute("SELECT COUNT(*) FROM schools;").fetchone()[0]
    if existing_count > 100 and len(parsed_rows) < existing_count * 0.90:
        record_etl_run(
            conn,
            "gias",
            "validation_failed",
            file_hash=file_hash,
            rows_processed=len(parsed_rows),
            notes=f"Row count dropped >10% ({len(parsed_rows)} vs {existing_count})",
        )
        conn.commit()
        conn.close()
        raise RuntimeError("GIAS validation gate failed: unexpected row drop.")

    # Diff existing schools for change events
    existing_map = {
        r["urn"]: (r["status"], r["headteacher"], r["trust_uid"])
        for r in conn.execute("SELECT urn, status, headteacher, trust_uid FROM schools;").fetchall()
    }
    changed_urns: List[str] = []
    change_events: List[tuple] = []

    with conn:
        for rec in parsed_rows:
            urn, status, trust_uid, head = rec[0], rec[5], rec[15], rec[17]
            prev = existing_map.get(urn)
            if prev is None:
                changed_urns.append(urn)
            elif prev != (status, head, trust_uid):
                changed_urns.append(urn)
                if prev[1] and head and prev[1] != head:
                    change_events.append((urn, "headteacher_change", f"Headteacher updated from {prev[1]} to {head}"))
                if prev[0] != status:
                    change_events.append((urn, "status_change", f"School status changed from {prev[0]} to {status}"))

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
            )
            ON CONFLICT(urn) DO UPDATE SET
                laestab=excluded.laestab,
                ukprn=excluded.ukprn,
                name=excluded.name,
                status=excluded.status,
                phase=excluded.phase,
                sector=excluded.sector,
                school_type=excluded.school_type,
                admissions_policy=excluded.admissions_policy,
                gender=excluded.gender,
                age_low=excluded.age_low,
                age_high=excluded.age_high,
                has_sixth_form=excluded.has_sixth_form,
                religious_character=excluded.religious_character,
                trust_uid=excluded.trust_uid,
                trust_name=excluded.trust_name,
                headteacher=excluded.headteacher,
                capacity=excluded.capacity,
                roll=excluded.roll,
                website_url=excluded.website_url,
                phone=excluded.phone,
                address=excluded.address,
                town=excluded.town,
                la_code=excluded.la_code,
                la_name=excluded.la_name,
                region=excluded.region,
                postcode=excluded.postcode,
                lat=excluded.lat,
                lng=excluded.lng,
                inspectorate=excluded.inspectorate,
                open_date=excluded.open_date,
                close_date=excluded.close_date,
                updated_at=datetime('now');
            """,
            parsed_rows,
        )

        if postcode_rows:
            conn.executemany(
                """
                INSERT INTO postcodes (postcode_norm, postcode, lat, lng, la_name)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(postcode_norm) DO UPDATE SET lat=excluded.lat, lng=excluded.lng;
                """,
                list(postcode_rows.values()),
            )

        if change_events:
            conn.executemany(
                "INSERT INTO school_change_events (urn, event_type, summary) VALUES (?, ?, ?);",
                change_events,
            )

        if links_csv_path and links_csv_path.exists():
            _ingest_lineage_links(conn, links_csv_path)

        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(
            """
            INSERT INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url)
            VALUES ('gias', 'Get Information about Schools (GIAS)', ?, ?, 'https://get-information-schools.service.gov.uk/')
            ON CONFLICT(source_key) DO UPDATE SET snapshot_label=excluded.snapshot_label, last_synced_at=excluded.last_synced_at;
            """,
            (f"GIAS Sync ({now_iso[:10]})", now_iso),
        )
        record_etl_run(
            conn,
            "gias",
            "success",
            release_id=now_iso[:10],
            file_hash=file_hash,
            rows_processed=len(parsed_rows),
            rows_changed=len(changed_urns),
        )

    rebuild_search_indexes(conn)
    conn.close()
    return {"status": "success", "rows": len(parsed_rows), "changed_urns": changed_urns}


def _ingest_lineage_links(conn, links_csv_path: Path) -> None:
    rows = []
    with links_csv_path.open("r", encoding="latin-1", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            urn = (row.get("URN") or "").strip()
            link_urn = (row.get("LinkURN") or "").strip()
            link_type = (row.get("LinkType") or "").strip()
            link_date = (row.get("LinkEstablishedDate") or "").strip() or None
            if urn and link_urn and "predecessor" in link_type.lower():
                rows.append((urn, link_urn, "Predecessor", link_date, f"{link_type} linked via GIAS"))
    if rows:
        conn.executemany(
            """
            INSERT INTO school_lineage (urn, predecessor_urn, link_type, link_date, note)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(urn, predecessor_urn) DO UPDATE SET link_date=excluded.link_date, note=excluded.note;
            """,
            rows,
        )
