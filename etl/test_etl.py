"""End-to-end verification tests for all 10 SchoolLens England ETL ingestors & scoring engine."""

from __future__ import annotations

import csv
import sqlite3
import tempfile
from pathlib import Path

from common import osgb36_to_wgs84, parse_float
from compute_scores import compute_all_scores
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


def _write_csv(path: Path, fieldnames: list[str], rows: list[dict], encoding: str = "utf-8") -> None:
    with path.open("w", encoding=encoding, newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def test_utilities() -> None:
    lat, lng = osgb36_to_wgs84(530250, 179700)
    assert 51.49 < lat < 51.51
    assert -0.14 < lng < -0.11
    assert parse_float("SUPP") is None
    assert parse_float("LOWCOV") is None
    assert parse_float("54.2%") == 54.2
    assert parse_float("£48,200") == 48200.0


def test_full_10_source_pipeline() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        db = d / "test.sqlite"

        # 1. GIAS
        gias = d / "gias.csv"
        _write_csv(
            gias,
            [
                "URN", "EstablishmentName", "PhaseOfEducation (name)", "EstablishmentStatus (name)",
                "EstablishmentTypeGroup (name)", "TypeOfEstablishment (name)", "AdmissionsPolicy (name)",
                "Gender (name)", "StatutoryLowAge", "StatutoryHighAge", "OfficialSixthForm (name)",
                "LA (code)", "LA (name)", "EstablishmentNumber", "Postcode", "Easting", "Northing",
                "InspectorateName (name)", "SchoolWebsite", "GOR (name)",
            ],
            [
                {
                    "URN": "900001", "EstablishmentName": "Test State Academy", "PhaseOfEducation (name)": "Secondary",
                    "EstablishmentStatus (name)": "Open", "EstablishmentTypeGroup (name)": "Academies",
                    "TypeOfEstablishment (name)": "Academy converter", "AdmissionsPolicy (name)": "Non-selective",
                    "Gender (name)": "Mixed", "StatutoryLowAge": "11", "StatutoryHighAge": "18",
                    "OfficialSixthForm (name)": "Has a sixth form", "LA (code)": "309", "LA (name)": "Croydon",
                    "EstablishmentNumber": "4001", "Postcode": "CR0 1AA", "Easting": "532500", "Northing": "165500",
                    "InspectorateName (name)": "Ofsted", "SchoolWebsite": "teststate.sch.uk", "GOR (name)": "London",
                },
                {
                    "URN": "900002", "EstablishmentName": "Test Indep College", "PhaseOfEducation (name)": "Not applicable",
                    "EstablishmentStatus (name)": "Open", "EstablishmentTypeGroup (name)": "Independent schools",
                    "TypeOfEstablishment (name)": "Other independent school", "AdmissionsPolicy (name)": "Selective",
                    "Gender (name)": "Mixed", "StatutoryLowAge": "11", "StatutoryHighAge": "18",
                    "OfficialSixthForm (name)": "Has a sixth form", "LA (code)": "309", "LA (name)": "Croydon",
                    "EstablishmentNumber": "6001", "Postcode": "CR2 6AA", "Easting": "533100", "Northing": "162800",
                    "InspectorateName (name)": "ISI", "SchoolWebsite": "testindep.org.uk", "GOR (name)": "London",
                },
            ],
            encoding="latin-1",
        )
        assert ingest_gias_csv(gias, db_path=db)["status"] == "success"
        assert ingest_gias_csv(gias, db_path=db)["status"] == "no_change"

        # 2. KS4 + IGCSE detection
        ks4 = d / "ks4.csv"
        _write_csv(
            ks4,
            ["school_urn", "t_pupils", "attainment8_average", "progress8_average", "engmath_95_percent", "ebacc_aps_average", "attainment8_average_fsm6cla1a", "attainment8_average_nfsm6cla1a", "attainment8_average_sen"],
            [
                {"school_urn": "900001", "t_pupils": "180", "attainment8_average": "54.0", "progress8_average": "NA", "engmath_95_percent": "60.0", "ebacc_aps_average": "4.8", "attainment8_average_fsm6cla1a": "46.0", "attainment8_average_nfsm6cla1a": "58.0", "attainment8_average_sen": "38.0"},
                {"school_urn": "900002", "t_pupils": "90", "attainment8_average": "17.2", "progress8_average": "NA", "engmath_95_percent": "5.0", "ebacc_aps_average": "1.1", "attainment8_average_fsm6cla1a": "NA", "attainment8_average_nfsm6cla1a": "NA", "attainment8_average_sen": "NA"},
            ],
        )
        assert ingest_ks4_csv(ks4, db_path=db)["status"] == "success"

        # 3. KS5 A-Level & Destinations
        ks5 = d / "ks5.csv"
        _write_csv(
            ks5,
            ["school_urn", "a_level_cohort", "aps_per_entry_alevel", "aps_per_entry_grade_alevel", "aab_percent"],
            [
                {"school_urn": "900001", "a_level_cohort": "120", "aps_per_entry_alevel": "39.5", "aps_per_entry_grade_alevel": "B", "aab_percent": "25.0"},
                {"school_urn": "900002", "a_level_cohort": "95", "aps_per_entry_alevel": "49.1", "aps_per_entry_grade_alevel": "A", "aab_percent": "56.0"},
            ],
        )
        assert ingest_ks5_csv(ks5, db_path=db)["status"] == "success"

        dest = d / "dest_ks4.csv"
        _write_csv(
            dest,
            ["school_urn", "characteristic_group", "overall", "education", "appren"],
            [{"school_urn": "900001", "characteristic_group": "Total", "overall": "97.0", "education": "91.5", "appren": "5.5"}],
        )
        assert ingest_destinations_csv(dest, stage="ks4", db_path=db)["status"] == "success"

        # 4. Admissions
        adm = d / "admissions.csv"
        _write_csv(
            adm,
            ["school_urn", "school_phase", "applications_received_pan", "times_put_as_1st_preference", "times_put_as_any_preferred_school", "total_number_of_offers", "number_1st_preference_offers"],
            [{"school_urn": "900001", "school_phase": "Secondary", "applications_received_pan": "200", "times_put_as_1st_preference": "320", "times_put_as_any_preferred_school": "780", "total_number_of_offers": "200", "number_1st_preference_offers": "176"}],
        )
        assert ingest_admissions_csv(adm, entry_year=2026, db_path=db)["status"] == "success"

        # 5. Absence + Exclusions non-destructive merge
        abs_csv = d / "absence.csv"
        _write_csv(
            abs_csv,
            ["school_urn", "sess_overall_percent", "sess_unauthorised_percent", "enrolments_pa_10_exact_percent"],
            [{"school_urn": "900001", "sess_overall_percent": "5.8", "sess_unauthorised_percent": "1.3", "enrolments_pa_10_exact_percent": "14.2"}],
        )
        assert ingest_absence_csv(abs_csv, academic_year="2024/25", db_path=db)["status"] == "success"

        excl_csv = d / "exclusions.csv"
        _write_csv(
            excl_csv,
            ["school_urn", "susp_rate", "perm_excl_rate"],
            [{"school_urn": "900001", "susp_rate": "6.1", "perm_excl_rate": "0.05"}],
        )
        assert ingest_exclusions_csv(excl_csv, academic_year="2024/25", db_path=db)["status"] == "success"

        # 6. Demographics & Parent View
        demo = d / "demo.csv"
        _write_csv(
            demo,
            ["urn", "fsm6_pct", "eal_pct", "sen_support_pct", "ehcp_pct", "idaci_score"],
            [{"urn": "900001", "fsm6_pct": "28.4", "eal_pct": "34.0", "sen_support_pct": "14.2", "ehcp_pct": "3.5", "idaci_score": "0.22"}],
        )
        assert ingest_demographics_csv(demo, db_path=db)["status"] == "success"

        pv = d / "pv.csv"
        _write_csv(
            pv,
            ["URN", "Submissions", "Q14 Yes %", "Q1 Agree %", "Q5 Agree %", "Q8 Agree %"],
            [{"URN": "900001", "Submissions": "145", "Q14 Yes %": "88", "Q1 Agree %": "90", "Q5 Agree %": "84", "Q8 Agree %": "85"}],
        )
        assert ingest_parent_view_csv(pv, db_path=db)["status"] == "success"

        # 7. Ofsted Report Card
        ofsted = d / "ofsted.csv"
        _write_csv(
            ofsted,
            ["URN", "Inspection number", "Inspection start date", "Curriculum and teaching", "Achievement", "Attendance and behaviour", "Inclusion", "Leadership and governance", "Safeguarding is effective?"],
            [{"URN": "900001", "Inspection number": "10345678", "Inspection start date": "2026-03-10", "Curriculum and teaching": "Exemplary", "Achievement": "Strong Standard", "Attendance and behaviour": "Strong Standard", "Inclusion": "Exemplary", "Leadership and governance": "Strong Standard", "Safeguarding is effective?": "Yes"}],
        )
        assert ingest_ofsted_csv(ofsted, db_path=db)["status"] == "success"

        # 8. Workforce & Finance (CFR per-pupil calculation)
        wf = d / "wf.csv"
        _write_csv(
            wf,
            ["school_urn", "pupil_to_qual_unqual_teacher_ratio", "mean_gross_fte_salary_of_all_teachers", "pct_teachers_with_qts", "avg_days_taken_all_teachers"],
            [{"school_urn": "900001", "pupil_to_qual_unqual_teacher_ratio": "15.2", "mean_gross_fte_salary_of_all_teachers": "50800", "pct_teachers_with_qts": "97.5", "avg_days_taken_all_teachers": "3.4"}],
        )
        assert ingest_workforce_csv(wf, db_path=db)["status"] == "success"

        fin = d / "fin.csv"
        _write_csv(
            fin,
            ["URN", "Number of pupils (FTE)", "Total Income", "Total Expenditure", "E01: Teaching staff", "E02: Supply teaching staff", "Revenue reserve"],
            [{"URN": "900001", "Number of pupils (FTE)": "1000", "Total Income": "7200000", "Total Expenditure": "7000000", "E01: Teaching staff": "3850000", "E02: Supply teaching staff": "75000", "Revenue reserve": "520000"}],
        )
        assert ingest_finance_csv(fin, db_path=db)["status"] == "success"

        # 9. ONSPD England postcodes + outcode centroids
        onspd = d / "onspd.csv"
        _write_csv(
            onspd,
            ["pcds", "ctry", "doterm", "lat", "long", "oslaua"],
            [
                {"pcds": "SW1A 1AA", "ctry": "E92000001", "doterm": "", "lat": "51.5010", "long": "-0.1416", "oslaua": "Westminster"},
                {"pcds": "SW1A 2AA", "ctry": "E92000001", "doterm": "", "lat": "51.5034", "long": "-0.1276", "oslaua": "Westminster"},
                {"pcds": "EH1 1AA", "ctry": "S92000003", "doterm": "", "lat": "55.9533", "long": "-3.1883", "oslaua": "Edinburgh"},
            ],
        )
        onspd_res = ingest_onspd_csv(onspd, db_path=db)
        assert onspd_res["status"] == "success" and onspd_res["outcodes"] == 1

        # 10. Compute all scores and verify every invariant
        assert compute_all_scores(db) == 2

        conn = sqlite3.connect(str(db))
        conn.row_factory = sqlite3.Row
        # Verify Absence + Exclusions merged without overwriting
        att = conn.execute("SELECT overall_attendance_pct, suspension_rate FROM attendance_exclusions WHERE urn = '900001'").fetchone()
        assert att["overall_attendance_pct"] == 94.2 and att["suspension_rate"] == 6.1
        # Verify FBIT computed per-pupil metrics
        f_row = conn.execute("SELECT income_per_pupil, supply_spend_per_pupil, teaching_spend_pct FROM finance WHERE urn = '900001'").fetchone()
        assert f_row["income_per_pupil"] == 7200 and f_row["supply_spend_per_pupil"] == 75 and f_row["teaching_spend_pct"] == 55.0
        # Verify Admissions derived oversubscription ratio & 1st-pref offer %
        a_row = conn.execute("SELECT first_pref_offer_pct, oversubscription_ratio FROM admissions WHERE urn = '900001'").fetchone()
        assert a_row["first_pref_offer_pct"] == 55.0 and a_row["oversubscription_ratio"] == 1.6
        # Verify Independent IGCSE safeguard withheld P1 while keeping P2 A-Level
        indep = conn.execute("SELECT p1_academic, p2_sixthform_dest FROM school_scores WHERE urn = '900002'").fetchone()
        assert indep["p1_academic"] is None and indep["p2_sixthform_dest"] is not None
        # Verify Scotland postcode excluded and SW1A outcode centroid computed
        assert conn.execute("SELECT 1 FROM postcodes WHERE postcode_norm = 'EH11AA'").fetchone() is None
        assert conn.execute("SELECT lat FROM postcodes WHERE postcode_norm = 'SW1A'").fetchone() is not None
        conn.close()


if __name__ == "__main__":
    test_utilities()
    test_full_10_source_pipeline()
    print("[PASS] All 10 UK Gov ETL ingestors, merge invariants, IGCSE safeguard, ONSPD, and scoring tests passed.")
