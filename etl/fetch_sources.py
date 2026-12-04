"""Automated UK Government Open Data Downloader (Pure Python stdlib).

Fetches daily DfE GIAS public extracts (`edubasealldata` + predecessor `links`)
and queries the DfE Explore Education Statistics (EES) REST API catalogue with
ETag caching and graceful fallback across dates.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, Optional

USER_AGENT = "SchoolLens-England-ETL/1.0 (+https://github.com/schoollens-england)"
GIAS_PUBLIC_BASE = "https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public"
EES_API_BASE = "https://api.education.gov.uk/statistics/v1"


def _load_manifest(raw_dir: Path) -> Dict[str, dict]:
    manifest_path = raw_dir / "manifest.json"
    if manifest_path.exists():
        try:
            return json.loads(manifest_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {}
    return {}


def _save_manifest(raw_dir: Path, manifest: Dict[str, dict]) -> None:
    raw_dir.mkdir(parents=True, exist_ok=True)
    (raw_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def download_url(url: str, dest: Path, raw_dir: Path, key: str) -> str:
    """Download URL with ETag conditional request support. Returns 'downloaded' | 'not_modified'."""
    raw_dir.mkdir(parents=True, exist_ok=True)
    manifest = _load_manifest(raw_dir)
    headers = {"User-Agent": USER_AGENT}
    prev_etag = manifest.get(key, {}).get("etag")
    if prev_etag and dest.exists():
        headers["If-None-Match"] = prev_etag

    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            tmp = dest.with_suffix(dest.suffix + ".part")
            with tmp.open("wb") as out:
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    out.write(chunk)
            tmp.replace(dest)
            manifest[key] = {
                "url": url,
                "etag": resp.headers.get("ETag"),
                "last_modified": resp.headers.get("Last-Modified"),
                "downloaded_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "file": str(dest.name),
            }
            _save_manifest(raw_dir, manifest)
            return "downloaded"
    except urllib.error.HTTPError as exc:
        if exc.code == 304:
            return "not_modified"
        raise


def fetch_latest_gias(raw_dir: Path) -> Dict[str, Optional[Path]]:
    """Fetch today's (or fallback yesterday's) GIAS daily establishments + links CSVs."""
    now = datetime.now(timezone.utc)
    estab_dest = raw_dir / "edubasealldata.csv"
    links_dest = raw_dir / "links_edubasealldata.csv"

    fetched_estab: Optional[Path] = None
    fetched_links: Optional[Path] = None

    for day_offset in range(0, 4):
        date_str = (now - timedelta(days=day_offset)).strftime("%Y%m%d")
        estab_url = f"{GIAS_PUBLIC_BASE}/edubasealldata{date_str}.csv"
        links_url = f"{GIAS_PUBLIC_BASE}/links_edubasealldata{date_str}.csv"
        try:
            status = download_url(estab_url, estab_dest, raw_dir, "gias_establishments")
            print(f"[FETCH] GIAS establishments ({date_str}): {status}")
            fetched_estab = estab_dest
            try:
                lstatus = download_url(links_url, links_dest, raw_dir, "gias_links")
                print(f"[FETCH] GIAS links ({date_str}): {lstatus}")
                fetched_links = links_dest
            except urllib.error.HTTPError:
                print(f"[WARN] GIAS links extract unavailable for {date_str}; continuing without links.")
            break
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                continue
            raise

    if fetched_estab is None:
        raise RuntimeError("Could not download GIAS daily extract from past 4 days.")

    return {"gias_csv": fetched_estab, "links_csv": fetched_links}


def fetch_ees_dataset_csv(dataset_id: str, dest: Path, raw_dir: Path) -> Path:
    """Download a CSV dataset directly from DfE Explore Education Statistics REST API."""
    url = f"{EES_API_BASE}/data-sets/{dataset_id}/csv"
    status = download_url(url, dest, raw_dir, f"ees_{dataset_id}")
    print(f"[FETCH] EES dataset {dataset_id}: {status}")
    return dest
