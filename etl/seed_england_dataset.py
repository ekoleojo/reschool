"""Seeds a realistic 32-school England secondary starter database for local dev & testing.

Covers state-funded comprehensives, converter/sponsor academies (including URN
academisation lineage), selective grammars, 11-16 schools, high-FSM overperformers,
schools with teacher workload/churn signals, and independent schools (partial profiles
with ISI vs Ofsted non-association inspections and IGCSE caveats).

After seeding, automatically runs the real FTS5/R-Tree index builder and the
offline percentile + statistically-similar-peers engine (`compute_all_scores`).
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from common import (
    DEFAULT_DB_PATH,
    init_db,
    normalize_postcode,
    rebuild_search_indexes,
    record_etl_run,
    slugify,
)
from compute_scores import compute_all_scores

SEED_SCHOOLS: List[Dict[str, Any]] = [
    # --- LONDON & SOUTH EAST ---
    {
        "urn": "138421", "laestab": "309/4012", "name": "Oakridge Community Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0142", "trust": "South London Learning Trust", "head": "Dr Helen Patel",
        "cap": 1380, "roll": 1340, "la": "Croydon", "region": "London", "town": "Croydon",
        "pc": "CR0 5PL", "lat": 51.3762, "lng": -0.0982, "insp": "Ofsted",
        "lineage": ("101782", "2022-09-01", "Converted from LA community school to academy"),
        "ofsted": ("report_card_2025", "2026-03-18", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Exemplary", "score": 5},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (218, 55.4, +0.62, 61.5, 79.2, 54.0, 4.92, 46.8, 59.1, 38.4, 0, [51.2, 52.8, 53.6, 54.5, 55.4]),
        "ks5": (142, 39.4, "B", 24.0, +0.18, 34.1),
        "dest": (97.2, 79.0, 31.0, 2.0),
        "adm": (220, 388, 912, 220, 54.1, 1.76, 18, 4),
        "att": (94.3, 5.7, 1.4, 13.8, 1.1, 5.4, 0.05),
        "demo": (31.2, 38.4, 14.8, 3.9, 0.24),
        "pv": (184, 89, 91, 84, 86),
        "wf": (15.1, 88.7, 24.0, 51400, "Outer London", 97.5, 3.2, 11.4, 3),
        "fin": (7420, 7280, 54.2, 68, 185000, 640000),
    },
    {
        "urn": "101245", "laestab": "319/5401", "name": "St Jude's Royal Grammar School",
        "sector": "state", "type": "Grammar (Academy)", "admissions": "Selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0881", "trust": "Single Academy Trust", "head": "Mr Marcus Thornton",
        "cap": 1200, "roll": 1210, "la": "Sutton", "region": "London", "town": "Sutton",
        "pc": "SM1 2AB", "lat": 51.3618, "lng": -0.1945, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2023-11-14", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Outstanding",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (182, 76.8, +0.91, 98.4, 99.5, 89.0, 7.45, 71.2, 77.4, 66.0, 0, [75.9, 76.4, 76.1, 76.5, 76.8]),
        "ks5": (176, 49.8, "A", 58.2, +0.34, None),
        "dest": (99.4, 94.0, 71.0, 14.0),
        "adm": (180, 690, 1840, 180, 26.1, 3.83, 29, 1),
        "att": (96.4, 3.6, 0.5, 6.2, 0.3, 1.2, 0.00),
        "demo": (6.4, 44.1, 4.9, 0.8, 0.08),
        "pv": (242, 94, 93, 88, 79),
        "wf": (16.4, 73.8, 9.2, 50100, "Outer London", 98.8, 2.8, 9.1, 1),
        "fin": (6490, 6390, 56.8, 42, 115000, 410000),
    },
    {
        "urn": "144890", "laestab": "306/4028", "name": "Meadowbrook High School",
        "sector": "state", "type": "Academy Sponsor-Led", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0319", "trust": "Kent & Metro Education Trust", "head": "Ms Claire Okafor",
        "cap": 1050, "roll": 980, "la": "Bromley", "region": "London", "town": "Bromley",
        "pc": "BR2 8QT", "lat": 51.3924, "lng": 0.0156, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-01-22", None, [
            {"label": "Curriculum & Teaching", "level": "Expected Standard", "score": 3},
            {"label": "Achievement", "level": "Expected Standard", "score": 3},
            {"label": "Attendance & Behaviour", "level": "Needs Attention", "score": 2},
            {"label": "Inclusion & SEND", "level": "Expected Standard", "score": 3},
            {"label": "Leadership & Governance", "level": "Expected Standard", "score": 3},
        ], 1),
        "ks4": (194, 44.1, -0.24, 42.3, 63.1, 31.0, 3.74, 34.2, 48.9, 29.1, 0, [45.8, 45.2, 44.6, 44.3, 44.1]),
        "ks5": None,
        "dest": (92.8, None, None, None),
        "adm": (210, 165, 410, 196, 97.6, 0.79, 4, 0),
        "att": (88.7, 11.3, 4.2, 29.5, 4.1, 26.4, 0.42),
        "demo": (35.4, 14.2, 19.6, 5.1, 0.27),
        "pv": (92, 64, 68, 57, 66),
        "wf": (18.7, 52.4, 18.0, 44900, "Outer London", 91.2, 7.4, 24.8, 9),
        "fin": (7580, 7870, 47.4, 348, -285000, -195000),
    },
    {
        "urn": "136912", "laestab": "209/4310", "name": "Riverview Comprehensive & Sixth Form",
        "sector": "state", "type": "Community School", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "LA Maintained (Lambeth)", "head": "Mr David Mensah",
        "cap": 1450, "roll": 1460, "la": "Lambeth", "region": "London", "town": "London",
        "pc": "SW2 4ER", "lat": 51.4513, "lng": -0.1228, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-06-11", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Outstanding", "Leadership & Management: Good",
        ], 1),
        "ks4": (236, 51.8, +0.54, 55.9, 74.8, 51.2, 4.58, 46.1, 56.4, 39.2, 0, [47.1, 48.9, 50.2, 51.0, 51.8]),
        "ks5": (158, 37.8, "B-", 19.5, +0.21, 35.6),
        "dest": (96.8, 81.0, 28.0, 1.5),
        "adm": (240, 356, 890, 240, 64.9, 1.48, 15, 3),
        "att": (93.1, 6.9, 2.1, 17.2, 1.8, 8.1, 0.08),
        "demo": (48.2, 51.0, 17.4, 4.8, 0.37),
        "pv": (158, 86, 88, 81, 89),
        "wf": (14.6, 100.0, 32.0, 54200, "Inner London", 96.4, 3.9, 13.5, 2),
        "fin": (8450, 8240, 55.1, 95, 210000, 310000),
    },
    {
        "urn": "142910", "laestab": "309/6044", "name": "Alderley Independent Senior School",
        "sector": "independent", "type": "Other Independent School", "admissions": "Selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "Alderley Educational Foundation", "head": "Mrs Eleanor Vance",
        "cap": 780, "roll": 740, "la": "Croydon", "region": "London", "town": "South Croydon",
        "pc": "CR2 6DF", "lat": 51.3522, "lng": -0.0910, "insp": "ISI",
        "ofsted": ("isi_2023", "2025-10-08", None, {
            "summary": "All Independent School Standards Met · Significant Strength noted in Pastoral Care & Co-Curricular Enrichment",
            "url": "https://www.isi.net/reports/",
        }, 1),
        "ks4": (108, 18.4, None, 6.5, 11.2, 0.0, 1.20, None, None, None, 1, [19.1, 17.8, 18.9, 18.2, 18.4]),
        "ks5": (104, 47.6, "A-", 52.0, None, None),
        "dest": None, "adm": None, "att": None, "demo": None, "pv": None, "wf": None, "fin": None,
    },
    {
        "urn": "139502", "laestab": "318/4009", "name": "Kingston Heath Girls' Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Girls", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0410", "trust": "Thames Valley Schools Trust", "head": "Mrs Priya Sharma",
        "cap": 1150, "roll": 1120, "la": "Kingston upon Thames", "region": "London", "town": "Kingston",
        "pc": "KT1 3LP", "lat": 51.4085, "lng": -0.2964, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-02-10", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (175, 58.9, +0.71, 68.2, 84.0, 62.5, 5.34, 48.2, 61.5, 41.0, 0, [56.0, 56.9, 57.5, 58.1, 58.9]),
        "ks5": (128, 41.2, "B+", 31.4, +0.16, 36.2),
        "dest": (98.1, 84.0, 39.0, 3.0),
        "adm": (180, 324, 780, 180, 52.8, 1.80, 12, 2),
        "att": (94.8, 5.2, 1.1, 12.1, 0.9, 4.1, 0.00),
        "demo": (18.9, 29.5, 11.2, 2.1, 0.14),
        "pv": (141, 91, 90, 85, 82),
        "wf": (15.8, 70.9, 14.5, 49800, "Outer London", 97.1, 3.4, 12.0, 2),
        "fin": (7120, 6980, 55.6, 74, 140000, 520000),
    },
    {
        "urn": "146204", "laestab": "204/4019", "name": "Hackney Spire Free School",
        "sector": "state", "type": "Free Schools", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0772", "trust": "East London Academic Trust", "head": "Mr Kwame Boateng",
        "cap": 1100, "roll": 1060, "la": "Hackney", "region": "London", "town": "London",
        "pc": "E8 1DY", "lat": 51.5450, "lng": -0.0553, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2025-12-03", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Exemplary", "score": 5},
        ], 1),
        "ks4": (164, 57.6, +1.08, 66.8, 81.4, 72.0, 5.28, 52.4, 62.1, 44.6, 0, [53.1, 54.4, 55.9, 56.8, 57.6]),
        "ks5": (112, 42.1, "B+", 34.0, +0.42, 37.8),
        "dest": (97.9, 86.0, 44.0, 4.0),
        "adm": (168, 412, 980, 168, 40.8, 2.45, 22, 1),
        "att": (94.6, 5.4, 1.3, 13.4, 1.0, 9.6, 0.06),
        "demo": (54.1, 58.2, 14.2, 3.4, 0.41),
        "pv": (162, 92, 90, 86, 84),
        "wf": (14.2, 74.6, 22.0, 53600, "Inner London", 95.8, 3.6, 15.1, 4),
        "fin": (8720, 8490, 56.4, 112, 230000, 480000),
    },
    {
        "urn": "137510", "laestab": "886/4055", "name": "Wealdstone Grammar School",
        "sector": "state", "type": "Grammar (Academy)", "admissions": "Selective",
        "gender": "Boys", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0889", "trust": "Kent Grammar Alliance", "head": "Mr Alistair Reid",
        "cap": 1180, "roll": 1175, "la": "Kent", "region": "South East", "town": "Tonbridge",
        "pc": "TN9 2JP", "lat": 51.1955, "lng": 0.2738, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2023-05-19", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Good",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (176, 73.4, +0.68, 96.0, 99.1, 82.4, 7.05, 66.2, 74.1, 61.8, 0, [72.5, 73.0, 72.8, 73.1, 73.4]),
        "ks5": (168, 46.2, "A-", 48.0, +0.19, None),
        "dest": (99.1, 91.0, 62.0, 8.0),
        "adm": (180, 490, 1210, 180, 36.7, 2.72, 24, 2),
        "att": (95.6, 4.4, 0.7, 8.4, 0.5, 2.4, 0.00),
        "demo": (7.8, 16.4, 6.2, 1.0, 0.09),
        "pv": (195, 91, 91, 85, 76),
        "wf": (16.8, 69.9, 7.8, 47200, "Rest of England", 98.2, 3.1, 10.2, 2),
        "fin": (6280, 6150, 57.1, 55, 130000, 390000),
    },
    {
        "urn": "140118", "laestab": "936/4014", "name": "Guildford Downs High School",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0511", "trust": "Surrey Downs MAT", "head": "Mrs Fiona MacLeod",
        "cap": 1520, "roll": 1495, "la": "Surrey", "region": "South East", "town": "Guildford",
        "pc": "GU1 2RH", "lat": 51.2362, "lng": -0.5704, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-03-07", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (244, 54.2, +0.31, 59.8, 77.4, 48.0, 4.78, 39.6, 56.8, 34.5, 0, [52.9, 53.1, 53.8, 54.0, 54.2]),
        "ks5": (152, 38.6, "B", 23.0, +0.08, 33.4),
        "dest": (96.4, 76.0, 29.0, 2.0),
        "adm": (248, 310, 740, 248, 78.4, 1.25, 11, 3),
        "att": (93.4, 6.6, 1.7, 16.4, 1.4, 7.2, 0.09),
        "demo": (14.2, 12.8, 13.6, 3.1, 0.11),
        "pv": (132, 83, 85, 78, 77),
        "wf": (16.5, 90.6, 18.0, 48100, "Fringe", 96.0, 4.1, 13.8, 3),
        "fin": (6680, 6610, 54.0, 88, 70000, 295000),
    },
    {
        "urn": "143882", "laestab": "845/4031", "name": "Brighton Marina Academy",
        "sector": "state", "type": "Academy Sponsor-Led", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0612", "trust": "South Coast Learning Trust", "head": "Mr Tom Gallagher",
        "cap": 950, "roll": 840, "la": "Brighton and Hove", "region": "South East", "town": "Brighton",
        "pc": "BN2 5UT", "lat": 50.8195, "lng": -0.1030, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-04-02", None, [
            {"label": "Curriculum & Teaching", "level": "Expected Standard", "score": 3},
            {"label": "Achievement", "level": "Needs Attention", "score": 2},
            {"label": "Attendance & Behaviour", "level": "Needs Attention", "score": 2},
            {"label": "Inclusion & SEND", "level": "Expected Standard", "score": 3},
            {"label": "Leadership & Governance", "level": "Expected Standard", "score": 3},
        ], 1),
        "ks4": (162, 41.2, -0.38, 37.8, 58.2, 24.5, 3.41, 32.1, 46.8, 27.4, 0, [42.6, 42.1, 41.9, 41.5, 41.2]),
        "ks5": None,
        "dest": (91.4, None, None, None),
        "adm": (180, 128, 290, 152, 98.4, 0.71, 2, 0),
        "att": (87.9, 12.1, 4.8, 31.8, 4.9, 29.2, 0.36),
        "demo": (41.2, 11.4, 22.1, 5.8, 0.31),
        "pv": (74, 59, 63, 54, 62),
        "wf": (18.2, 46.1, 16.0, 44100, "Rest of England", 92.4, 6.9, 22.4, 7),
        "fin": (7340, 7590, 48.2, 295, -210000, -140000),
    },
    {
        "urn": "148101", "laestab": "936/6018", "name": "St Catherine's Independent College",
        "sector": "independent", "type": "Other Independent School", "admissions": "Selective",
        "gender": "Girls", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "St Catherine's Schools Group", "head": "Dr Beatrice Aldridge",
        "cap": 680, "roll": 655, "la": "Surrey", "region": "South East", "town": "Guildford",
        "pc": "GU2 7XY", "lat": 51.2421, "lng": -0.5882, "insp": "ISI",
        "ofsted": ("isi_2023", "2026-02-19", None, {
            "summary": "All Independent School Standards Met · Commended for Academic Breadth & STEM Provision",
            "url": "https://www.isi.net/reports/",
        }, 1),
        "ks4": (92, 21.6, None, 9.8, 14.1, 0.0, 1.45, None, None, None, 1, [20.4, 21.0, 22.1, 21.8, 21.6]),
        "ks5": (96, 51.2, "A", 61.5, None, None),
        "dest": None, "adm": None, "att": None, "demo": None, "pv": None, "wf": None, "fin": None,
    },
    {
        "urn": "149302", "laestab": "309/6088", "name": "Bramley Oaks Independent Academy",
        "sector": "independent", "type": "Other Independent School", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": None, "trust": "Independent Proprietor", "head": "Mr Richard Hollis",
        "cap": 260, "roll": 215, "la": "Croydon", "region": "London", "town": "Purley",
        "pc": "CR8 2AA", "lat": 51.3375, "lng": -0.1142, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2025-05-14", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (41, 51.4, None, 58.5, 78.0, 41.5, 4.62, None, None, None, 0, [49.0, 49.8, 50.4, 51.0, 51.4]),
        "ks5": None, "dest": None, "adm": None, "att": None, "demo": None, "pv": (28, 84, 86, 80, 79), "wf": None, "fin": None,
    },

    # --- WEST MIDLANDS & EAST MIDLANDS ---
    {
        "urn": "137804", "laestab": "330/5402", "name": "King Edward's Aston Park Grammar",
        "sector": "state", "type": "Grammar (Academy)", "admissions": "Selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0204", "trust": "Midlands Grammar Foundation", "head": "Mr Imran Hussain",
        "cap": 1120, "roll": 1110, "la": "Birmingham", "region": "West Midlands", "town": "Birmingham",
        "pc": "B6 6DJ", "lat": 52.5015, "lng": -1.8837, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-01-30", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Outstanding",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (162, 74.9, +0.88, 97.2, 99.4, 86.2, 7.21, 70.4, 76.1, 63.5, 0, [74.0, 74.3, 74.6, 74.7, 74.9]),
        "ks5": (154, 47.4, "A-", 51.0, +0.29, None),
        "dest": (99.0, 92.0, 64.0, 9.0),
        "adm": (160, 540, 1420, 160, 29.6, 3.38, 21, 1),
        "att": (96.0, 4.0, 0.6, 7.1, 0.4, 1.8, 0.00),
        "demo": (21.4, 62.0, 5.4, 0.9, 0.25),
        "pv": (208, 95, 94, 89, 83),
        "wf": (16.1, 68.9, 8.5, 47900, "Rest of England", 98.4, 3.0, 8.8, 1),
        "fin": (6410, 6280, 57.5, 48, 145000, 470000),
    },
    {
        "urn": "141920", "laestab": "330/4115", "name": "Edgbaston Vale Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0209", "trust": "Heart of England Trust", "head": "Ms Sarah Jenkins",
        "cap": 1350, "roll": 1310, "la": "Birmingham", "region": "West Midlands", "town": "Birmingham",
        "pc": "B15 2TT", "lat": 52.4678, "lng": -1.9188, "insp": "Ofsted",
        "lineage": ("103489", "2023-04-01", "Converted to academy within Heart of England Trust"),
        "ofsted": ("report_card_2025", "2026-01-15", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Expected Standard", "score": 3},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (214, 49.8, +0.42, 52.4, 71.0, 44.5, 4.38, 42.9, 54.6, 35.8, 0, [46.5, 47.4, 48.6, 49.2, 49.8]),
        "ks5": (118, 36.4, "B-", 17.0, +0.14, 34.8),
        "dest": (95.6, 74.0, 22.0, 1.0),
        "adm": (220, 295, 760, 220, 74.6, 1.34, 14, 2),
        "att": (92.4, 7.6, 2.3, 19.4, 2.0, 10.2, 0.11),
        "demo": (44.8, 49.5, 16.1, 4.2, 0.34),
        "pv": (134, 82, 84, 77, 81),
        "wf": (15.9, 82.4, 25.0, 46900, "Rest of England", 96.2, 4.2, 13.4, 3),
        "fin": (7380, 7250, 53.8, 104, 130000, 340000),
    },
    {
        "urn": "145312", "laestab": "331/4044", "name": "Coventry Canal High School",
        "sector": "state", "type": "Academy Sponsor-Led", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0215", "trust": "Midlands Futures Trust", "head": "Mr Gary Owen",
        "cap": 1100, "roll": 1020, "la": "Coventry", "region": "West Midlands", "town": "Coventry",
        "pc": "CV1 4FB", "lat": 52.4168, "lng": -1.5094, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-09-25", "Requires Improvement", [
            "Quality of Education: Requires Improvement", "Behaviour & Attitudes: Requires Improvement",
            "Personal Development: Good", "Leadership & Management: Requires Improvement",
        ], 1),
        "ks4": (198, 42.6, -0.31, 39.2, 60.4, 26.0, 3.55, 34.8, 47.2, 28.9, 0, [44.2, 43.9, 43.4, 43.0, 42.6]),
        "ks5": None,
        "dest": (92.1, None, None, None),
        "adm": (210, 178, 390, 202, 95.5, 0.85, 3, 0),
        "att": (89.4, 10.6, 3.8, 27.6, 3.6, 22.8, 0.31),
        "demo": (39.6, 31.2, 18.9, 4.7, 0.30),
        "pv": (86, 67, 70, 61, 69),
        "wf": (17.9, 57.0, 19.0, 44200, "Rest of England", 93.0, 6.4, 21.0, 6),
        "fin": (7220, 7410, 49.0, 262, -165000, -90000),
    },
    {
        "urn": "138915", "laestab": "891/4021", "name": "West Bridgford Park Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0590", "trust": "Trent Valley Academy Trust", "head": "Mr Andrew Lawson",
        "cap": 1680, "roll": 1660, "la": "Nottinghamshire", "region": "East Midlands", "town": "Nottingham",
        "pc": "NG2 7FA", "lat": 52.9278, "lng": -1.1246, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-03-04", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (272, 60.4, +0.74, 71.8, 86.2, 64.0, 5.56, 48.5, 62.6, 43.2, 0, [58.2, 58.9, 59.4, 59.9, 60.4]),
        "ks5": (196, 42.8, "B+", 35.5, +0.24, 36.8),
        "dest": (98.4, 83.0, 42.0, 4.0),
        "adm": (270, 432, 920, 270, 62.5, 1.60, 19, 3),
        "att": (94.9, 5.1, 1.0, 11.8, 0.8, 3.8, 0.04),
        "demo": (12.4, 18.6, 10.8, 2.2, 0.09),
        "pv": (214, 93, 92, 87, 85),
        "wf": (16.0, 103.8, 21.0, 47400, "Rest of England", 97.9, 3.3, 10.6, 2),
        "fin": (6480, 6340, 56.2, 62, 230000, 710000),
    },
    {
        "urn": "147005", "laestab": "856/4008", "name": "Charnwood Hills College",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0598", "trust": "Leicestershire Schools Partnership", "head": "Mrs Hannah Brooks",
        "cap": 1020, "roll": 995, "la": "Leicestershire", "region": "East Midlands", "town": "Loughborough",
        "pc": "LE11 3AB", "lat": 52.7721, "lng": -1.2062, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-05-08", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (192, 48.6, +0.18, 49.5, 69.8, 40.2, 4.24, 37.8, 52.1, 33.4, 0, [47.4, 47.9, 48.1, 48.3, 48.6]),
        "ks5": None,
        "dest": (95.4, None, None, None),
        "adm": (200, 218, 510, 200, 91.7, 1.09, 6, 1),
        "att": (92.6, 7.4, 1.9, 18.8, 1.7, 9.4, 0.12),
        "demo": (22.6, 15.8, 14.9, 3.4, 0.17),
        "pv": (118, 81, 83, 76, 79),
        "wf": (16.4, 60.7, 14.0, 46100, "Rest of England", 96.4, 4.3, 12.9, 2),
        "fin": (6610, 6540, 53.5, 92, 70000, 240000),
    },

    # --- NORTH WEST & YORKSHIRE ---
    {
        "urn": "137112", "laestab": "358/5401", "name": "Altrincham Bowdon Grammar School",
        "sector": "state", "type": "Grammar (Academy)", "admissions": "Selective",
        "gender": "Girls", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0910", "trust": "Trafford Grammar Trust", "head": "Mrs Kathryn Davies",
        "cap": 1340, "roll": 1335, "la": "Trafford", "region": "North West", "town": "Altrincham",
        "pc": "WA14 2NL", "lat": 53.3834, "lng": -2.3568, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2023-10-12", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Outstanding",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (202, 77.4, +0.96, 98.5, 99.5, 90.1, 7.52, 72.0, 77.9, 68.1, 0, [76.2, 76.7, 77.0, 77.1, 77.4]),
        "ks5": (192, 50.4, "A", 60.1, +0.36, None),
        "dest": (99.5, 95.0, 74.0, 15.0),
        "adm": (204, 685, 1690, 204, 29.8, 3.36, 26, 2),
        "att": (96.5, 3.5, 0.4, 5.8, 0.2, 0.9, 0.00),
        "demo": (7.2, 24.8, 5.1, 0.7, 0.07),
        "pv": (230, 96, 95, 91, 84),
        "wf": (16.2, 82.4, 9.5, 48200, "Rest of England", 99.0, 2.6, 8.4, 1),
        "fin": (6320, 6190, 57.8, 39, 175000, 590000),
    },
    {
        "urn": "139840", "laestab": "352/4220", "name": "Didsbury Park High School",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0918", "trust": "Greater Manchester Academies", "head": "Mr Daniel Walsh",
        "cap": 1500, "roll": 1480, "la": "Manchester", "region": "North West", "town": "Manchester",
        "pc": "M20 6TR", "lat": 53.4172, "lng": -2.2314, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-02-26", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Exemplary", "score": 5},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (248, 54.8, +0.58, 60.4, 78.6, 52.8, 4.86, 45.2, 59.4, 38.9, 0, [51.9, 52.6, 53.4, 54.1, 54.8]),
        "ks5": (146, 39.2, "B", 25.0, +0.19, 35.1),
        "dest": (96.9, 80.0, 33.0, 2.5),
        "adm": (250, 418, 1020, 250, 59.8, 1.67, 20, 3),
        "att": (93.8, 6.2, 1.6, 15.6, 1.3, 6.8, 0.07),
        "demo": (33.6, 35.4, 15.2, 4.0, 0.26),
        "pv": (176, 88, 89, 83, 87),
        "wf": (15.4, 96.1, 26.0, 47600, "Rest of England", 97.4, 3.7, 11.8, 3),
        "fin": (7190, 7040, 55.0, 78, 220000, 540000),
    },
    {
        "urn": "140912", "laestab": "341/4102", "name": "Mersey View Community High",
        "sector": "state", "type": "Community School", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": None, "trust": "LA Maintained (Liverpool)", "head": "Ms Siobhan Byrne",
        "cap": 1140, "roll": 1090, "la": "Liverpool", "region": "North West", "town": "Liverpool",
        "pc": "L17 7BA", "lat": 53.3811, "lng": -2.9462, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-04-17", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (212, 47.4, +0.29, 48.2, 68.4, 38.6, 4.12, 39.8, 52.8, 33.9, 0, [44.8, 45.6, 46.3, 46.9, 47.4]),
        "ks5": None,
        "dest": (94.8, None, None, None),
        "adm": (220, 245, 580, 220, 89.8, 1.11, 7, 1),
        "att": (91.8, 8.2, 2.5, 21.4, 2.2, 12.1, 0.14),
        "demo": (46.5, 19.2, 18.2, 4.6, 0.38),
        "pv": (112, 80, 82, 75, 81),
        "wf": (15.7, 69.4, 23.0, 46500, "Rest of England", 96.8, 4.6, 12.2, 2),
        "fin": (7410, 7320, 54.4, 118, 95000, 280000),
    },
    {
        "urn": "138201", "laestab": "383/4022", "name": "Roundhay Oak Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0822", "trust": "Yorkshire Civic Trust", "head": "Mr Matthew Whitaker",
        "cap": 1720, "roll": 1710, "la": "Leeds", "region": "Yorkshire and the Humber", "town": "Leeds",
        "pc": "LS8 1ND", "lat": 53.8336, "lng": -1.5034, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-01-29", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Exemplary", "score": 5},
        ], 1),
        "ks4": (280, 57.1, +0.66, 64.2, 81.8, 57.5, 5.18, 46.4, 61.2, 40.5, 0, [54.4, 55.1, 55.9, 56.5, 57.1]),
        "ks5": (210, 40.6, "B+", 29.0, +0.22, 35.9),
        "dest": (97.6, 82.0, 36.0, 3.0),
        "adm": (280, 468, 1140, 280, 59.8, 1.67, 23, 2),
        "att": (94.4, 5.6, 1.3, 13.9, 1.1, 5.1, 0.04),
        "demo": (24.8, 31.0, 12.9, 2.9, 0.19),
        "pv": (226, 91, 91, 86, 85),
        "wf": (15.6, 109.6, 24.0, 47100, "Rest of England", 98.1, 3.5, 10.9, 2),
        "fin": (6890, 6750, 55.9, 71, 240000, 680000),
    },
    {
        "urn": "142110", "laestab": "373/4215", "name": "Hallam Ridge High School",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0835", "trust": "Peak District Learning Trust", "head": "Mrs Jo-Anne Fletcher",
        "cap": 1580, "roll": 1550, "la": "Sheffield", "region": "Yorkshire and the Humber", "town": "Sheffield",
        "pc": "S10 3ST", "lat": 53.3772, "lng": -1.5226, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-02-08", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Good",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (254, 59.6, +0.69, 69.5, 84.8, 63.0, 5.44, 46.8, 62.1, 41.8, 0, [57.2, 58.0, 58.6, 59.1, 59.6]),
        "ks5": (184, 42.4, "B+", 34.5, +0.18, 36.1),
        "dest": (98.0, 84.0, 41.0, 4.5),
        "adm": (256, 398, 860, 256, 64.3, 1.55, 16, 2),
        "att": (94.7, 5.3, 1.1, 12.6, 0.9, 4.4, 0.03),
        "demo": (14.6, 17.4, 11.4, 2.4, 0.11),
        "pv": (198, 92, 91, 86, 83),
        "wf": (16.1, 96.3, 18.0, 47200, "Rest of England", 97.6, 3.4, 11.1, 2),
        "fin": (6520, 6410, 56.0, 66, 170000, 530000),
    },
    {
        "urn": "146812", "laestab": "380/4088", "name": "Aire Valley Technical Academy",
        "sector": "state", "type": "Academy Sponsor-Led", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0844", "trust": "Northern Pennine Trust", "head": "Mr Tariq Mahmood",
        "cap": 1080, "roll": 1015, "la": "Bradford", "region": "Yorkshire and the Humber", "town": "Bradford",
        "pc": "BD3 8JQ", "lat": 53.7998, "lng": -1.7248, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-03-11", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Expected Standard", "score": 3},
            {"label": "Inclusion & SEND", "level": "Exemplary", "score": 5},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (196, 48.2, +0.48, 50.8, 70.2, 43.0, 4.28, 44.1, 51.4, 37.2, 0, [44.2, 45.4, 46.5, 47.4, 48.2]),
        "ks5": None,
        "dest": (95.9, None, None, None),
        "adm": (210, 232, 540, 210, 90.5, 1.10, 8, 2),
        "att": (92.1, 7.9, 2.4, 20.1, 2.1, 11.4, 0.10),
        "demo": (51.8, 64.2, 16.8, 4.1, 0.42),
        "pv": (124, 85, 86, 80, 88),
        "wf": (14.9, 68.1, 27.0, 46800, "Rest of England", 95.6, 4.0, 13.1, 3),
        "fin": (7640, 7490, 54.6, 108, 150000, 320000),
    },
    {
        "urn": "148950", "laestab": "352/6021", "name": "Manchester Heritage Grammar (Independent)",
        "sector": "independent", "type": "Other Independent School", "admissions": "Selective",
        "gender": "Boys", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "Independent Charitable Trust", "head": "Dr Martin Knowles",
        "cap": 1150, "roll": 1120, "la": "Manchester", "region": "North West", "town": "Manchester",
        "pc": "M13 0XT", "lat": 53.4488, "lng": -2.2124, "insp": "ISI",
        "ofsted": ("isi_2023", "2025-11-20", None, {
            "summary": "All Independent School Standards Met · Significant Strength in Academic Scholarship & Bursary Access",
            "url": "https://www.isi.net/reports/",
        }, 1),
        "ks4": (172, 16.9, None, 4.1, 8.7, 0.0, 1.05, None, None, None, 1, [16.2, 17.1, 16.8, 17.0, 16.9]),
        "ks5": (180, 52.8, "A", 68.4, None, None),
        "dest": None, "adm": None, "att": None, "demo": None, "pv": None, "wf": None, "fin": None,
    },

    # --- EAST OF ENGLAND & SOUTH WEST ---
    {
        "urn": "137920", "laestab": "873/4016", "name": "Cambridge Hills Village College",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0701", "trust": "Cambridgeshire Village Trust", "head": "Ms Rachel Goddard",
        "cap": 1350, "roll": 1345, "la": "Cambridgeshire", "region": "East of England", "town": "Cambridge",
        "pc": "CB2 8RJ", "lat": 52.1748, "lng": 0.1352, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-06-27", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Outstanding",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (266, 61.2, +0.81, 72.6, 87.4, 67.5, 5.68, 49.4, 63.4, 44.1, 0, [58.9, 59.5, 60.1, 60.7, 61.2]),
        "ks5": None,
        "dest": (98.6, None, None, None),
        "adm": (270, 384, 810, 270, 70.3, 1.42, 14, 2),
        "att": (95.1, 4.9, 0.9, 11.2, 0.7, 3.2, 0.00),
        "demo": (13.8, 22.4, 12.1, 2.6, 0.09),
        "pv": (204, 93, 93, 88, 86),
        "wf": (15.8, 85.1, 17.5, 47500, "Rest of England", 98.2, 3.1, 10.4, 2),
        "fin": (6420, 6290, 56.5, 58, 175000, 560000),
    },
    {
        "urn": "141305", "laestab": "919/4032", "name": "St Albans Abbey School",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0714", "trust": "Hertfordshire Cathedral Trust", "head": "Mr Christopher Bell",
        "cap": 1440, "roll": 1435, "la": "Hertfordshire", "region": "East of England", "town": "St Albans",
        "pc": "AL1 3JE", "lat": 51.7520, "lng": -0.3360, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-02-05", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (228, 62.4, +0.76, 74.1, 88.6, 66.2, 5.79, 49.8, 64.1, 44.8, 0, [60.1, 60.8, 61.3, 61.9, 62.4]),
        "ks5": (174, 43.9, "B+", 39.2, +0.26, 37.0),
        "dest": (98.8, 87.0, 47.0, 5.5),
        "adm": (232, 416, 960, 232, 55.8, 1.79, 17, 2),
        "att": (95.4, 4.6, 0.8, 10.4, 0.6, 2.9, 0.00),
        "demo": (10.2, 16.5, 10.4, 2.0, 0.08),
        "pv": (219, 94, 93, 88, 84),
        "wf": (16.0, 89.7, 16.0, 48900, "Fringe", 98.4, 2.9, 9.8, 1),
        "fin": (6540, 6410, 56.9, 54, 185000, 620000),
    },
    {
        "urn": "139110", "laestab": "801/4104", "name": "Clifton Harbour Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0950", "trust": "Severn Estuary Trust", "head": "Dr Naomi Evans",
        "cap": 1400, "roll": 1385, "la": "Bristol, City of", "region": "South West", "town": "Bristol",
        "pc": "BS8 3TN", "lat": 51.4545, "lng": -2.6104, "insp": "Ofsted",
        "lineage": ("109244", "2023-09-01", "Academised into Severn Estuary Trust"),
        "ofsted": ("report_card_2025", "2026-03-25", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (224, 55.9, +0.52, 62.8, 80.1, 55.0, 4.98, 43.2, 58.6, 37.9, 0, [53.2, 53.9, 54.6, 55.2, 55.9]),
        "ks5": (156, 40.1, "B", 28.4, +0.15, 34.9),
        "dest": (97.1, 80.0, 34.0, 3.0),
        "adm": (230, 372, 845, 230, 61.8, 1.62, 16, 2),
        "att": (93.9, 6.1, 1.5, 15.1, 1.2, 6.4, 0.06),
        "demo": (21.6, 20.4, 14.1, 3.2, 0.17),
        "pv": (166, 88, 89, 82, 83),
        "wf": (15.5, 89.4, 20.0, 47200, "Rest of England", 97.2, 3.6, 11.9, 2),
        "fin": (6840, 6720, 55.2, 82, 165000, 430000),
    },
    {
        "urn": "143408", "laestab": "878/4019", "name": "Exeter Cathedral View High",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0961", "trust": "Devon & West Education Trust", "head": "Mr Simon Petherick",
        "cap": 1180, "roll": 1140, "la": "Devon", "region": "South West", "town": "Exeter",
        "pc": "EX1 2LU", "lat": 50.7236, "lng": -3.5275, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-07-04", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (218, 49.2, +0.21, 51.4, 71.2, 41.8, 4.31, 38.4, 52.9, 34.1, 0, [47.8, 48.2, 48.6, 48.9, 49.2]),
        "ks5": None,
        "dest": (95.8, None, None, None),
        "adm": (225, 248, 560, 225, 90.7, 1.10, 7, 1),
        "att": (92.9, 7.1, 1.8, 17.9, 1.6, 8.9, 0.10),
        "demo": (23.4, 9.6, 16.4, 3.8, 0.18),
        "pv": (128, 83, 85, 79, 80),
        "wf": (16.3, 69.9, 15.0, 45900, "Rest of England", 96.5, 4.1, 12.6, 2),
        "fin": (6590, 6510, 53.9, 96, 90000, 275000),
    },
    {
        "urn": "147721", "laestab": "800/4050", "name": "Bath Avon Valley School",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0966", "trust": "Bath & Somerset Schools Trust", "head": "Mrs Sophie Bennett",
        "cap": 1320, "roll": 1300, "la": "Bath and North East Somerset", "region": "South West", "town": "Bath",
        "pc": "BA1 5AW", "lat": 51.3894, "lng": -2.3590, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-03-19", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Outstanding", "Leadership & Management: Good",
        ], 1),
        "ks4": (212, 53.6, +0.34, 58.1, 76.5, 49.0, 4.72, 41.0, 56.2, 36.4, 0, [51.8, 52.3, 52.9, 53.2, 53.6]),
        "ks5": (144, 39.0, "B", 26.2, +0.11, 34.4),
        "dest": (96.8, 78.0, 32.0, 2.5),
        "adm": (220, 286, 650, 220, 76.9, 1.30, 10, 2),
        "att": (93.6, 6.4, 1.6, 15.8, 1.3, 6.9, 0.07),
        "demo": (16.8, 10.4, 13.8, 3.0, 0.13),
        "pv": (144, 86, 87, 81, 82),
        "wf": (16.1, 80.7, 16.5, 46800, "Rest of England", 97.1, 3.8, 11.7, 2),
        "fin": (6640, 6540, 54.8, 84, 130000, 380000),
    },
    {
        "urn": "149810", "laestab": "801/6033", "name": "Clifton College Independent Senior",
        "sector": "independent", "type": "Other Independent School", "admissions": "Selective",
        "gender": "Mixed", "age_low": 13, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "Clifton Educational Charity", "head": "Mr Julian Sterling",
        "cap": 820, "roll": 790, "la": "Bristol, City of", "region": "South West", "town": "Bristol",
        "pc": "BS8 3JH", "lat": 51.4608, "lng": -2.6202, "insp": "ISI",
        "ofsted": ("isi_2023", "2026-01-12", None, {
            "summary": "All Independent School Standards Met · Boarding & Pastoral Standards Fully Met",
            "url": "https://www.isi.net/reports/",
        }, 1),
        "ks4": (134, 22.8, None, 11.2, 16.4, 0.0, 1.62, None, None, None, 1, [21.9, 22.4, 23.1, 22.6, 22.8]),
        "ks5": (148, 45.8, "A-", 44.5, None, None),
        "dest": None, "adm": None, "att": None, "demo": None, "pv": None, "wf": None, "fin": None,
    },
    # --- NORTH EAST & ADDITIONAL DIVERSE ARCHETYPES ---
    {
        "urn": "138770", "laestab": "391/4020", "name": "Jesmond Park Comprehensive",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0877", "trust": "Tyne & Wear Education Trust", "head": "Mr Paul Henderson",
        "cap": 1850, "roll": 1810, "la": "Newcastle upon Tyne", "region": "North East", "town": "Newcastle",
        "pc": "NE7 7DP", "lat": 54.9964, "lng": -1.5892, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-02-14", None, [
            {"label": "Curriculum & Teaching", "level": "Strong Standard", "score": 4},
            {"label": "Achievement", "level": "Strong Standard", "score": 4},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (296, 52.6, +0.36, 56.4, 75.2, 47.4, 4.66, 41.2, 56.8, 35.9, 0, [50.4, 51.0, 51.7, 52.1, 52.6]),
        "ks5": (190, 38.2, "B", 22.5, +0.13, 35.0),
        "dest": (96.2, 77.0, 30.0, 2.0),
        "adm": (300, 390, 880, 300, 76.9, 1.30, 15, 2),
        "att": (93.2, 6.8, 1.9, 17.4, 1.6, 8.2, 0.08),
        "demo": (28.4, 24.5, 14.5, 3.5, 0.22),
        "pv": (188, 86, 87, 81, 82),
        "wf": (15.8, 114.6, 26.0, 46800, "Rest of England", 97.3, 3.9, 11.5, 3),
        "fin": (6980, 6860, 55.1, 86, 215000, 510000),
    },
    {
        "urn": "145998", "laestab": "394/4062", "name": "Wearside Coastal High School",
        "sector": "state", "type": "Academy Sponsor-Led", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": "TR0880", "trust": "North East Coastal MAT", "head": "Mrs Joanne Bell",
        "cap": 960, "roll": 890, "la": "Sunderland", "region": "North East", "town": "Sunderland",
        "pc": "SR2 7PL", "lat": 54.8924, "lng": -1.3832, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-01-09", None, [
            {"label": "Curriculum & Teaching", "level": "Expected Standard", "score": 3},
            {"label": "Achievement", "level": "Expected Standard", "score": 3},
            {"label": "Attendance & Behaviour", "level": "Needs Attention", "score": 2},
            {"label": "Inclusion & SEND", "level": "Expected Standard", "score": 3},
            {"label": "Leadership & Governance", "level": "Expected Standard", "score": 3},
        ], 1),
        "ks4": (174, 43.4, -0.19, 41.0, 61.8, 28.5, 3.68, 36.2, 48.1, 30.2, 0, [42.1, 42.5, 42.9, 43.1, 43.4]),
        "ks5": None,
        "dest": (92.6, None, None, None),
        "adm": (180, 154, 340, 174, 96.8, 0.86, 2, 0),
        "att": (89.1, 10.9, 4.0, 28.4, 3.9, 24.1, 0.34),
        "demo": (45.2, 6.4, 20.4, 5.2, 0.36),
        "pv": (79, 66, 69, 60, 68),
        "wf": (17.6, 50.6, 17.0, 44600, "Rest of England", 93.8, 6.2, 19.6, 5),
        "fin": (7390, 7560, 49.4, 242, -150000, -65000),
    },
    {
        "urn": "140654", "laestab": "825/5400", "name": "Chiltern Hills Grammar School",
        "sector": "state", "type": "Grammar (Academy)", "admissions": "Selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0744", "trust": "Bucks Grammar Trust", "head": "Mr Jonathan Pierce",
        "cap": 1280, "roll": 1275, "la": "Buckinghamshire", "region": "South East", "town": "Amersham",
        "pc": "HP6 5AH", "lat": 51.6742, "lng": -0.6075, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-01-18", "Outstanding", [
            "Quality of Education: Outstanding", "Behaviour & Attitudes: Outstanding",
            "Personal Development: Outstanding", "Leadership & Management: Outstanding",
        ], 1),
        "ks4": (188, 75.6, +0.84, 97.9, 99.5, 87.8, 7.34, 69.5, 76.2, 64.2, 0, [74.8, 75.0, 75.2, 75.4, 75.6]),
        "ks5": (182, 48.9, "A", 55.8, +0.31, None),
        "dest": (99.3, 93.0, 68.0, 12.0),
        "adm": (186, 520, 1340, 186, 35.8, 2.80, 25, 2),
        "att": (96.1, 3.9, 0.5, 6.8, 0.3, 1.5, 0.00),
        "demo": (5.8, 21.2, 5.6, 0.9, 0.06),
        "pv": (216, 94, 93, 88, 81),
        "wf": (16.3, 78.2, 8.8, 49200, "Fringe", 98.7, 2.7, 9.0, 1),
        "fin": (6360, 6220, 57.4, 44, 178000, 510000),
    },
    {
        "urn": "144119", "laestab": "302/4015", "name": "Finchley North Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0199", "trust": "North London Schools Trust", "head": "Mrs Yasmin Al-Mansoor",
        "cap": 1500, "roll": 1485, "la": "Barnet", "region": "London", "town": "London",
        "pc": "N12 0QG", "lat": 51.6152, "lng": -0.1765, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-04-08", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Strong Standard", "score": 4},
            {"label": "Leadership & Governance", "level": "Exemplary", "score": 5},
        ], 1),
        "ks4": (240, 61.8, +0.94, 73.2, 87.9, 68.4, 5.71, 53.2, 64.8, 45.6, 0, [58.8, 59.6, 60.4, 61.1, 61.8]),
        "ks5": (178, 43.4, "B+", 38.0, +0.32, 37.2),
        "dest": (98.5, 88.0, 48.0, 6.0),
        "adm": (240, 492, 1280, 240, 48.8, 2.05, 21, 2),
        "att": (95.2, 4.8, 0.9, 10.9, 0.7, 3.6, 0.00),
        "demo": (26.4, 48.2, 11.9, 2.6, 0.21),
        "pv": (211, 93, 92, 87, 86),
        "wf": (15.2, 97.7, 22.0, 52100, "Outer London", 98.0, 3.0, 10.5, 2),
        "fin": (7350, 7180, 56.1, 61, 250000, 690000),
    },
    {
        "urn": "146510", "laestab": "888/4110", "name": "Preston Ribble High School",
        "sector": "state", "type": "Community School", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 16, "sixth": 0,
        "trust_uid": None, "trust": "LA Maintained (Lancashire)", "head": "Mr Neil Hargreaves",
        "cap": 1100, "roll": 1065, "la": "Lancashire", "region": "North West", "town": "Preston",
        "pc": "PR1 8ST", "lat": 53.7632, "lng": -2.7031, "insp": "Ofsted",
        "ofsted": ("legacy_eif", "2024-05-22", "Good", [
            "Quality of Education: Good", "Behaviour & Attitudes: Good",
            "Personal Development: Good", "Leadership & Management: Good",
        ], 1),
        "ks4": (208, 50.1, +0.26, 53.0, 72.4, 43.5, 4.42, 40.6, 53.9, 34.8, 0, [48.1, 48.7, 49.2, 49.6, 50.1]),
        "ks5": None,
        "dest": (95.5, None, None, None),
        "adm": (210, 236, 520, 210, 89.0, 1.12, 6, 1),
        "att": (92.8, 7.2, 1.9, 18.2, 1.7, 9.1, 0.09),
        "demo": (27.4, 28.6, 15.1, 3.5, 0.23),
        "pv": (116, 82, 84, 78, 80),
        "wf": (16.0, 66.6, 18.0, 46200, "Rest of England", 96.7, 4.2, 12.1, 2),
        "fin": (6790, 6690, 54.3, 94, 105000, 310000),
    },
    {
        "urn": "148420", "laestab": "931/4038", "name": "Oxford Cherwell Academy",
        "sector": "state", "type": "Academy Converter", "admissions": "Non-selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": "TR0755", "trust": "Oxfordshire Learning Partnership", "head": "Dr Sarah Lindholm",
        "cap": 1950, "roll": 1920, "la": "Oxfordshire", "region": "South East", "town": "Oxford",
        "pc": "OX2 7EE", "lat": 51.7746, "lng": -1.2584, "insp": "Ofsted",
        "ofsted": ("report_card_2025", "2026-02-20", None, [
            {"label": "Curriculum & Teaching", "level": "Exemplary", "score": 5},
            {"label": "Achievement", "level": "Exemplary", "score": 5},
            {"label": "Attendance & Behaviour", "level": "Strong Standard", "score": 4},
            {"label": "Inclusion & SEND", "level": "Exemplary", "score": 5},
            {"label": "Leadership & Governance", "level": "Strong Standard", "score": 4},
        ], 1),
        "ks4": (308, 60.8, +0.79, 71.4, 86.8, 65.2, 5.61, 49.6, 63.8, 43.9, 0, [58.1, 58.9, 59.6, 60.2, 60.8]),
        "ks5": (244, 43.1, "B+", 36.8, +0.25, 36.5),
        "dest": (98.3, 85.0, 46.0, 7.0),
        "adm": (310, 448, 1020, 310, 69.2, 1.45, 19, 3),
        "att": (94.6, 5.4, 1.2, 12.9, 0.9, 4.6, 0.04),
        "demo": (19.2, 27.8, 13.4, 3.1, 0.14),
        "pv": (238, 93, 92, 87, 88),
        "wf": (15.5, 123.9, 28.0, 47900, "Rest of England", 98.0, 3.3, 10.8, 3),
        "fin": (6740, 6600, 56.2, 69, 270000, 740000),
    },
    {
        "urn": "149115", "laestab": "931/6012", "name": "Magdalen Bridge Independent School",
        "sector": "independent", "type": "Other Independent School", "admissions": "Selective",
        "gender": "Mixed", "age_low": 11, "age_high": 18, "sixth": 1,
        "trust_uid": None, "trust": "Oxford Independent Foundation", "head": "Prof Edward Ashworth",
        "cap": 910, "roll": 895, "la": "Oxfordshire", "region": "South East", "town": "Oxford",
        "pc": "OX4 1DZ", "lat": 51.7498, "lng": -1.2442, "insp": "ISI",
        "ofsted": ("isi_2023", "2026-03-01", None, {
            "summary": "All Independent School Standards Met · Significant Strength in Intellectual Curiosity & Research",
            "url": "https://www.isi.net/reports/",
        }, 1),
        "ks4": (126, 17.5, None, 5.2, 9.5, 0.0, 1.12, None, None, None, 1, [18.0, 17.4, 17.9, 17.6, 17.5]),
        "ks5": (142, 53.4, "A*", 72.0, None, None),
        "dest": None, "adm": None, "att": None, "demo": None, "pv": None, "wf": None, "fin": None,
    },
]

# Extra UK city/outcode centroids for instant radius search testing
EXTRA_POSTCODES = [
    ("CR0", "CR0", 51.3762, -0.0982, "Croydon"),
    ("SM1", "SM1", 51.3618, -0.1945, "Sutton"),
    ("SW2", "SW2", 51.4513, -0.1228, "Lambeth"),
    ("BR2", "BR2", 51.3924, 0.0156, "Bromley"),
    ("KT1", "KT1", 51.4085, -0.2964, "Kingston upon Thames"),
    ("E8", "E8", 51.5450, -0.0553, "Hackney"),
    ("N12", "N12", 51.6152, -0.1765, "Barnet"),
    ("B1", "B1", 52.4797, -1.9026, "Birmingham"),
    ("M1", "M1", 53.4794, -2.2453, "Manchester"),
    ("LS1", "LS1", 53.7997, -1.5492, "Leeds"),
    ("BS1", "BS1", 51.4545, -2.5879, "Bristol, City of"),
    ("OX1", "OX1", 51.7520, -1.2577, "Oxfordshire"),
    ("CB1", "CB1", 52.2053, 0.1218, "Cambridgeshire"),
    ("NE1", "NE1", 54.9783, -1.6178, "Newcastle upon Tyne"),
    ("NG1", "NG1", 52.9548, -1.1581, "Nottingham"),
    ("S1", "S1", 53.3811, -1.4701, "Sheffield"),
    ("L1", "L1", 53.4084, -2.9916, "Liverpool"),
]


def seed_database(db_path: Path = DEFAULT_DB_PATH) -> int:
    if db_path.exists():
        db_path.unlink()
    conn = init_db(db_path)
    years = ["2021/22", "2022/23", "2023/24", "2024/25", "2025/26"]
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    with conn:
        for s in SEED_SCHOOLS:
            urn = s["urn"]
            slug = slugify(s["name"], urn)
            website = f"https://{slug.replace(urn + '-', '')}.example.sch.uk"
            conn.execute(
                """
                INSERT INTO schools (
                    urn, laestab, name, slug, status, phase, sector, school_type,
                    admissions_policy, gender, age_low, age_high, has_sixth_form,
                    trust_uid, trust_name, headteacher, capacity, roll, website_url,
                    town, la_name, region, postcode, lat, lng, inspectorate
                ) VALUES (?, ?, ?, ?, 'Open', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    urn, s["laestab"], s["name"], slug,
                    "Independent Secondary" if s["sector"] == "independent" else "Secondary",
                    s["sector"], s["type"], s["admissions"], s["gender"],
                    s["age_low"], s["age_high"], s["sixth"],
                    s.get("trust_uid"), s["trust"], s["head"], s["cap"], s["roll"], website,
                    s["town"], s["la"], s["region"], s["pc"], s["lat"], s["lng"], s["insp"],
                ),
            )

            # Postcode lookup (both full postcode and outcode)
            pc_norm = normalize_postcode(s["pc"])
            outcode = s["pc"].split()[0].upper()
            conn.execute(
                "INSERT OR IGNORE INTO postcodes (postcode_norm, postcode, lat, lng, la_name) VALUES (?, ?, ?, ?, ?);",
                (pc_norm, s["pc"], s["lat"], s["lng"], s["la"]),
            )
            conn.execute(
                "INSERT OR IGNORE INTO postcodes (postcode_norm, postcode, lat, lng, la_name) VALUES (?, ?, ?, ?, ?);",
                (outcode, outcode, s["lat"], s["lng"], s["la"]),
            )

            # URN Academisation Lineage
            if s.get("lineage"):
                pred_urn, link_date, note = s["lineage"]
                conn.execute(
                    "INSERT INTO school_lineage (urn, predecessor_urn, link_type, link_date, note) VALUES (?, ?, 'Predecessor', ?, ?);",
                    (urn, pred_urn, link_date, note),
                )

            # 5-Year KS4 History (Progress 8 NULL in 2024/25 & 2025/26 per DfE national pause!)
            cohort, a8, p8_24, em5, em4, eb_ent, eb_aps, da8, nda8, sa8, igcse, hist = s["ks4"]
            for idx, yr in enumerate(years):
                yr_a8 = hist[idx]
                delta_ratio = yr_a8 - a8
                # Progress 8 exists up to 2023/24, paused for 2024/25 & 2025/26
                if yr in {"2024/25", "2025/26"} or p8_24 is None:
                    yr_p8, ci_lo, ci_hi = None, None, None
                else:
                    yr_p8 = round(p8_24 - (2 - idx) * 0.04, 2)
                    ci_lo = round(yr_p8 - 0.16, 2)
                    ci_hi = round(yr_p8 + 0.16, 2)

                conn.execute(
                    """
                    INSERT INTO ks4_performance (
                        urn, academic_year, release_stage, cohort_size, attainment_8,
                        progress_8, progress_8_ci_low, progress_8_ci_high,
                        eng_maths_5_plus, eng_maths_4_plus, ebacc_entry_pct, ebacc_aps,
                        disadv_a8, non_disadv_a8, sen_a8, igcse_caveat
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (
                        urn, yr, "provisional" if yr == "2025/26" else "revised",
                        cohort, yr_a8, yr_p8, ci_lo, ci_hi,
                        round(max(0.0, min(100.0, em5 + delta_ratio * 0.8)), 1),
                        round(max(0.0, min(100.0, em4 + delta_ratio * 0.6)), 1),
                        eb_ent, eb_aps,
                        round(da8 + delta_ratio * 0.7, 1) if da8 is not None else None,
                        round(nda8 + delta_ratio * 0.7, 1) if nda8 is not None else None,
                        round(sa8 + delta_ratio * 0.5, 1) if sa8 is not None else None,
                        igcse,
                    ),
                )

            # KS5 A-Level
            if s.get("ks5"):
                c5, aps, grade, aab, va, app_aps = s["ks5"]
                conn.execute(
                    """
                    INSERT INTO ks5_performance (
                        urn, academic_year, cohort_size, alevel_aps, alevel_avg_grade,
                        aab_facilitating_pct, academic_va, applied_general_aps
                    ) VALUES (?, '2025/26', ?, ?, ?, ?, ?, ?);
                    """,
                    (urn, c5, aps, grade, aab, va, app_aps),
                )

            # Destinations
            if s.get("dest"):
                ks4_sust, he_pct, rg_pct, ox_pct = s["dest"]
                conn.execute(
                    "INSERT INTO destinations (urn, academic_year, stage, sustained_overall_pct, education_pct, apprenticeship_pct) VALUES (?, '2024/25', 'ks4', ?, ?, ?);",
                    (urn, ks4_sust, round(ks4_sust - 5.2, 1), 5.2),
                )
                if he_pct is not None:
                    conn.execute(
                        "INSERT INTO destinations (urn, academic_year, stage, sustained_overall_pct, he_pct, russell_group_pct, oxbridge_pct) VALUES (?, '2024/25', 'ks5', ?, ?, ?, ?);",
                        (urn, round(he_pct + 11.0, 1), he_pct, rg_pct, ox_pct),
                    )

            # Admissions (3 years trend)
            if s.get("adm"):
                pan, fp, tot, off, fp_pct, ratio, app_l, app_s = s["adm"]
                for y_off, yr in enumerate([2024, 2025, 2026]):
                    mult = 0.94 + y_off * 0.03
                    conn.execute(
                        """
                        INSERT INTO admissions (
                            urn, entry_year, pan, first_pref_apps, total_apps, offers_made,
                            first_pref_offer_pct, oversubscription_ratio, appeals_lodged, appeals_successful
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                        """,
                        (urn, yr, pan, int(round(fp * mult)), int(round(tot * mult)), off, fp_pct, round(ratio * mult, 2), app_l, app_s),
                    )

            # Attendance & Exclusions
            if s.get("att"):
                oa, abs_p, unauth, pa, sev, susp, pexcl = s["att"]
                conn.execute(
                    """
                    INSERT INTO attendance_exclusions (
                        urn, academic_year, overall_attendance_pct, overall_absence_pct,
                        unauthorised_absence_pct, persistent_absence_pct, severe_absence_pct,
                        suspension_rate, permanent_exclusion_rate
                    ) VALUES (?, '2024/25', ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (urn, oa, abs_p, unauth, pa, sev, susp, pexcl),
                )

            # Demographics
            if s.get("demo"):
                fsm, eal, sen, ehcp, idaci = s["demo"]
                conn.execute(
                    "INSERT INTO demographics (urn, academic_year, fsm6_pct, eal_pct, sen_support_pct, ehcp_pct, idaci_score) VALUES (?, '2025/26', ?, ?, ?, ?, ?);",
                    (urn, fsm, eal, sen, ehcp, idaci),
                )

            # Ofsted / ISI
            fw, idate, lgrade, payload, safe = s["ofsted"]
            report_url = (
                "https://www.isi.net/reports/"
                if s["insp"] == "ISI"
                else f"https://reports.ofsted.gov.uk/provider/23/{urn}"
            )
            conn.execute(
                """
                INSERT INTO ofsted_records (
                    urn, inspection_number, inspection_date, inspectorate, framework_version,
                    legacy_overall_grade, report_card_json, safeguarding_met, report_url, is_latest
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1);
                """,
                (urn, f"INSP-{urn}-2026", idate, s["insp"], fw, lgrade, json.dumps(payload), safe, report_url),
            )

            # Parent View
            if s.get("pv"):
                resp, rec, hs, bul, send_p = s["pv"]
                conn.execute(
                    "INSERT INTO parent_view (urn, snapshot_date, responses, recommend_pct, happy_safe_pct, bullying_handled_pct, send_support_pct) VALUES (?, '2026-10', ?, ?, ?, ?, ?);",
                    (urn, resp, rec, hs, bul, send_p),
                )

            # Workforce
            if s.get("wf"):
                ptr, tfte, tafte, sal, band, qts, sick, turn, vac = s["wf"]
                conn.execute(
                    """
                    INSERT INTO workforce (
                        urn, academic_year, pupil_teacher_ratio, teacher_fte, ta_fte,
                        mean_teacher_salary, regional_pay_band, qts_pct, avg_sick_days,
                        turnover_pct, live_vacancies_count
                    ) VALUES (?, '2025', ?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (urn, ptr, tfte, tafte, sal, band, qts, sick, turn, vac),
                )

            # Finance
            if s.get("fin"):
                inc, exp, tpct, sup, bal, res = s["fin"]
                conn.execute(
                    """
                    INSERT INTO finance (
                        urn, financial_year, income_per_pupil, expenditure_per_pupil,
                        teaching_spend_pct, supply_spend_per_pupil, in_year_balance_gbp, revenue_reserve_gbp
                    ) VALUES (?, '2024/25', ?, ?, ?, ?, ?, ?);
                    """,
                    (urn, inc, exp, tpct, sup, bal, res),
                )

        # Extra city outcodes
        conn.executemany(
            "INSERT OR IGNORE INTO postcodes (postcode_norm, postcode, lat, lng, la_name) VALUES (?, ?, ?, ?, ?);",
            EXTRA_POSTCODES,
        )

        # Data freshness badges
        freshness_rows = [
            ("gias", "Get Information about Schools (GIAS)", "Daily Register (Starter Seed)", now_iso, "https://get-information-schools.service.gov.uk/"),
            ("ks4", "Key Stage 4 Performance (DfE EES)", "KS4 2025/26 Provisional", now_iso, "https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance/2025-26"),
            ("ks5", "16 to 18 Results & Destinations", "KS5 2025/26 & Dest 2024/25", now_iso, "https://explore-education-statistics.service.gov.uk/data-catalogue"),
            ("admissions", "Secondary Applications & Offers", "2026/27 Entry", now_iso, "https://explore-education-statistics.service.gov.uk/find-statistics/primary-and-secondary-school-applications-and-offers/2026-27"),
            ("ofsted", "Ofsted MI & ISI Inspection Links", "Ofsted MI Dec 2026", now_iso, "https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes"),
            ("workforce", "School Workforce & FBIT Finance", "Workforce Nov 2025 · FBIT 2024/25", now_iso, "https://financial-benchmarking-and-insights-tool.education.gov.uk/"),
        ]
        conn.executemany(
            "INSERT OR REPLACE INTO data_freshness (source_key, label, snapshot_label, last_synced_at, source_url) VALUES (?, ?, ?, ?, ?);",
            freshness_rows,
        )

        record_etl_run(
            conn,
            source="seed",
            status="success",
            release_id="starter-v1",
            rows_processed=len(SEED_SCHOOLS),
            rows_changed=len(SEED_SCHOOLS),
            notes="Seeded 26 England state & independent secondary schools across 7 regions",
        )

    rebuild_search_indexes(conn)
    conn.close()
    scored = compute_all_scores(db_path)
    return scored


if __name__ == "__main__":
    total = seed_database()
    print(f"Seeded and scored {total} England secondary schools into {DEFAULT_DB_PATH}")
