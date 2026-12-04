"""End-to-end verification tests for SchoolLens England ETL & scoring engine."""

from __future__ import annotations

import csv
import sqlite3
import tempfile
from pathlib import Path

from common import osgb36_to_wgs84, parse_float
from compute_scores import compute_all_scores
from ingest_ees_ofsted import ingest_ks4_csv, ingest_ofsted_csv
from ingest_gias import ingest_gias_csv


def test_utilities() -> None:
    # Big Ben (TQ 302 797 -> ~51.5007, -0.1246)
    lat, lng = osgb36_to_wgs84(530250, 179700)
    assert 51.49 < lat < 51.51, f"Unexpected lat: {lat}"
    assert -0.14 < lng < -0.11, f"Unexpected lng: {lng}"

    assert parse_float("SUPP") is None
    assert parse_float("LOWCOV") is None
    assert parse_float("54.2%") == 54.2
    assert parse_float("£48,200") == 48200.0


def test_csv_ingest_and_idempotency() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        db_path = tmp_dir / "test.sqlite"

        gias_csv = tmp_dir / "gias.csv"
        with gias_csv.open("w", encoding="latin-1", newline="") as f:
            writer = csv.DictWriter(
                f,
                fieldnames=[
                    "URN", "EstablishmentName", "PhaseOfEducation (name)",
                    "EstablishmentStatus (name)", "EstablishmentTypeGroup (name)",
                    "TypeOfEstablishment (name)", "AdmissionsPolicy (name)",
                    "Gender (name)", "StatutoryLowAge", "StatutoryHighAge",
                    "OfficialSixthForm (name)", "LA (code)", "LA (name)",
                    "EstablishmentNumber", "Postcode", "Easting", "Northing",
                    "InspectorateName (name)", "SchoolWebsite", "GOR (name)",
                ],
            )
            writer.writeheader()
            writer.writerow({
                "URN": "900001", "EstablishmentName": "Test State Academy",
                "PhaseOfEducation (name)": "Secondary", "EstablishmentStatus (name)": "Open",
                "EstablishmentTypeGroup (name)": "Academies", "TypeOfEstablishment (name)": "Academy converter",
                "AdmissionsPolicy (name)": "Non-selective", "Gender (name)": "Mixed",
                "StatutoryLowAge": "11", "StatutoryHighAge": "18",
                "OfficialSixthForm (name)": "Has a sixth form", "LA (code)": "309",
                "LA (name)": "Croydon", "EstablishmentNumber": "4001", "Postcode": "CR0 1AA",
                "Easting": "532500", "Northing": "165500", "InspectorateName (name)": "Ofsted",
                "SchoolWebsite": "teststate.sch.uk", "GOR (name)": "London",
            })
            writer.writerow({
                "URN": "900002", "EstablishmentName": "Test Indep College",
                "PhaseOfEducation (name)": "Not applicable", "EstablishmentStatus (name)": "Open",
                "EstablishmentTypeGroup (name)": "Independent schools", "TypeOfEstablishment (name)": "Other independent school",
                "AdmissionsPolicy (name)": "Selective", "Gender (name)": "Mixed",
                "StatutoryLowAge": "11", "StatutoryHighAge": "18",
                "OfficialSixthForm (name)": "Has a sixth form", "LA (code)": "309",
                "LA (name)": "Croydon", "EstablishmentNumber": "6001", "Postcode": "CR2 6AA",
                "Easting": "533100", "Northing": "162800", "InspectorateName (name)": "ISI",
                "SchoolWebsite": "testindep.org.uk", "GOR (name)": "London",
            })

        res1 = ingest_gias_csv(gias_csv, db_path=db_path)
        assert res1["status"] == "success" and res1["rows"] == 2
        res2 = ingest_gias_csv(gias_csv, db_path=db_path)
        assert res2["status"] == "no_change", "Identical SHA-256 should skip cleanly"

        # KS4 ingest (provisional -> revised + IGCSE detection)
        ks4_csv = tmp_dir / "ks4.csv"
        with ks4_csv.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(
                f,
                fieldnames=["school_urn", "t_pupils", "attainment8_average", "progress8_average", "engmath_95_percent", "ebacc_aps_average"],
            )
            writer.writeheader()
            writer.writerow({"school_urn": "900001", "t_pupils": "180", "attainment8_average": "54.0", "progress8_average": "NA", "engmath_95_percent": "60.0", "ebacc_aps_average": "4.8"})
            writer.writerow({"school_urn": "900002", "t_pupils": "90", "attainment8_average": "17.2", "progress8_average": "NA", "engmath_95_percent": "5.0", "ebacc_aps_average": "1.1"})

        ks4_res = ingest_ks4_csv(ks4_csv, academic_year="2025/26", release_stage="provisional", db_path=db_path)
        assert ks4_res["status"] == "success" and ks4_res["rows"] == 2

        # Ofsted Report Card ingest
        ofsted_csv = tmp_dir / "ofsted.csv"
        with ofsted_csv.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(
                f,
                fieldnames=[
                    "URN", "Inspection number", "Inspection start date",
                    "Curriculum and teaching", "Achievement", "Attendance and behaviour",
                    "Inclusion", "Leadership and governance", "Safeguarding is effective?",
                ],
            )
            writer.writeheader()
            writer.writerow({
                "URN": "900001", "Inspection number": "10345678", "Inspection start date": "2026-03-10",
                "Curriculum and teaching": "Exemplary", "Achievement": "Strong Standard",
                "Attendance and behaviour": "Strong Standard", "Inclusion": "Exemplary",
                "Leadership and governance": "Strong Standard", "Safeguarding is effective?": "Yes",
            })

        of_res = ingest_ofsted_csv(ofsted_csv, db_path=db_path)
        assert of_res["status"] == "success"

        scored = compute_all_scores(db_path)
        assert scored == 2

        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        indep_ks4 = conn.execute("SELECT igcse_caveat FROM ks4_performance WHERE urn = '900002'").fetchone()
        assert indep_ks4["igcse_caveat"] == 1, "Independent IGCSE caveat should auto-trigger"
        indep_score = conn.execute("SELECT p1_academic FROM school_scores WHERE urn = '900002'").fetchone()
        assert indep_score["p1_academic"] is None, "IGCSE-distorted KS4 must be withheld from P1"
        conn.close()


if __name__ == "__main__":
    test_utilities()
    test_csv_ingest_and_idempotency()
    print("[PASS] All ETL utility, idempotency, IGCSE detection, Report Card, and scoring tests passed.")
