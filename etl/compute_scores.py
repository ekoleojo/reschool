"""Offline ranking & statistically similar schools peer benchmark engine.

Implements the exact methodology specified in ranking_methodology.md:
- Empirical percentile ranks on [0, 100] with direction inversion for negative metrics
- Small-cohort Empirical Bayes shrinkage toward median (k0 = 30)
- Dynamic internal pillar weighting (handles 11-16 schools without 6th Form & P8 pause)
- Independent school IGCSE safeguard (withholds distorted KS4 P1 score)
- k-Nearest Neighbours statistically similar peer matching (within Selective vs Non-Selective)
"""

from __future__ import annotations

import json
import math
import statistics
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from common import DEFAULT_DB_PATH, get_connection

SHRINKAGE_K0 = 30.0
MIN_PARENT_VIEW_RESPONSES = 20
PEER_K = 20


def empirical_percentiles(
    values: Dict[str, float],
    invert: bool = False,
    cohorts: Optional[Dict[str, int]] = None,
) -> Dict[str, float]:
    """Compute empirical percentile ranks on [0, 100] with optional cohort shrinkage."""
    if not values:
        return {}
    n = len(values)
    sorted_items = sorted(values.items(), key=lambda kv: kv[1])

    # Average rank for ties
    ranks: Dict[str, float] = {}
    i = 0
    while i < n:
        j = i
        while j + 1 < n and sorted_items[j + 1][1] == sorted_items[i][1]:
            j += 1
        avg_rank = (i + j) / 2.0 + 1.0  # 1-based
        for k in range(i, j + 1):
            ranks[sorted_items[k][0]] = avg_rank
        i = j + 1

    out: Dict[str, float] = {}
    for urn, r in ranks.items():
        pct = 100.0 * (r - 0.5) / n
        if invert:
            pct = 100.0 - pct
        if cohorts and urn in cohorts and cohorts[urn] is not None and cohorts[urn] > 0:
            c = float(cohorts[urn])
            pct = (c / (c + SHRINKAGE_K0)) * pct + (SHRINKAGE_K0 / (c + SHRINKAGE_K0)) * 50.0
        out[urn] = round(pct, 1)
    return out


def weighted_average(components: List[Tuple[Optional[float], float]]) -> Optional[float]:
    active = [(v, w) for v, w in components if v is not None and w > 0]
    if not active:
        return None
    total_w = sum(w for _, w in active)
    return round(sum(v * w for v, w in active) / total_w, 1)


def z_standardize(values: Dict[str, float]) -> Dict[str, float]:
    if len(values) < 2:
        return {k: 0.0 for k in values}
    nums = list(values.values())
    mean = statistics.fmean(nums)
    stdev = statistics.pstdev(nums) or 1.0
    return {k: (v - mean) / stdev for k, v in values.items()}


def compute_all_scores(db_path: Path = DEFAULT_DB_PATH) -> int:
    conn = get_connection(db_path)
    schools = conn.execute(
        "SELECT urn, name, sector, admissions_policy, has_sixth_form FROM schools WHERE status = 'Open';"
    ).fetchall()

    # Load latest year row per URN for each fact table
    ks4_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT k.* FROM ks4_performance k
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM ks4_performance GROUP BY urn
            ) m ON k.urn = m.urn AND k.academic_year = m.max_y;
            """
        ).fetchall()
    }
    ks5_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT k.* FROM ks5_performance k
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM ks5_performance GROUP BY urn
            ) m ON k.urn = m.urn AND k.academic_year = m.max_y;
            """
        ).fetchall()
    }
    dest_ks4 = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT d.* FROM destinations d
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM destinations WHERE stage = 'ks4' GROUP BY urn
            ) m ON d.urn = m.urn AND d.academic_year = m.max_y AND d.stage = 'ks4';
            """
        ).fetchall()
    }
    dest_ks5 = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT d.* FROM destinations d
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM destinations WHERE stage = 'ks5' GROUP BY urn
            ) m ON d.urn = m.urn AND d.academic_year = m.max_y AND d.stage = 'ks5';
            """
        ).fetchall()
    }
    att_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT a.* FROM attendance_exclusions a
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM attendance_exclusions GROUP BY urn
            ) m ON a.urn = m.urn AND a.academic_year = m.max_y;
            """
        ).fetchall()
    }
    demo_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT d.* FROM demographics d
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM demographics GROUP BY urn
            ) m ON d.urn = m.urn AND d.academic_year = m.max_y;
            """
        ).fetchall()
    }
    pv_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT p.* FROM parent_view p
            INNER JOIN (
                SELECT urn, MAX(snapshot_date) AS max_d FROM parent_view GROUP BY urn
            ) m ON p.urn = m.urn AND p.snapshot_date = m.max_d;
            """
        ).fetchall()
    }
    wf_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT w.* FROM workforce w
            INNER JOIN (
                SELECT urn, MAX(academic_year) AS max_y FROM workforce GROUP BY urn
            ) m ON w.urn = m.urn AND w.academic_year = m.max_y;
            """
        ).fetchall()
    }
    fin_rows = {
        r["urn"]: r
        for r in conn.execute(
            """
            SELECT f.* FROM finance f
            INNER JOIN (
                SELECT urn, MAX(financial_year) AS max_y FROM finance GROUP BY urn
            ) m ON f.urn = m.urn AND f.financial_year = m.max_y;
            """
        ).fetchall()
    }

    # --- Build Metric Dictionaries (excluding IGCSE-distorted independent KS4 from percentile pool) ---
    ks4_cohorts = {u: r["cohort_size"] for u, r in ks4_rows.items() if r["cohort_size"]}
    valid_ks4 = {u: r for u, r in ks4_rows.items() if not r["igcse_caveat"]}

    p_a8 = empirical_percentiles({u: r["attainment_8"] for u, r in valid_ks4.items() if r["attainment_8"] is not None}, False, ks4_cohorts)
    p_p8 = empirical_percentiles({u: r["progress_8"] for u, r in valid_ks4.items() if r["progress_8"] is not None}, False, ks4_cohorts)
    p_em5 = empirical_percentiles({u: r["eng_maths_5_plus"] for u, r in valid_ks4.items() if r["eng_maths_5_plus"] is not None}, False, ks4_cohorts)
    p_ebacc = empirical_percentiles({u: r["ebacc_aps"] for u, r in valid_ks4.items() if r["ebacc_aps"] is not None}, False, ks4_cohorts)

    # Pillar 2: Destinations & 6th Form
    p_ks4_dest = empirical_percentiles({u: r["sustained_overall_pct"] for u, r in dest_ks4.items() if r["sustained_overall_pct"] is not None})
    p_alevel = empirical_percentiles({u: r["alevel_aps"] for u, r in ks5_rows.items() if r["alevel_aps"] is not None})
    p_post18 = empirical_percentiles(
        {
            u: (r["he_pct"] or 0) * 0.6 + (r["russell_group_pct"] or 0) * 0.4
            for u, r in dest_ks5.items()
            if r["he_pct"] is not None
        }
    )

    # Pillar 3: Attendance & Behaviour Climate
    p_att = empirical_percentiles({u: r["overall_attendance_pct"] for u, r in att_rows.items() if r["overall_attendance_pct"] is not None})
    p_pa = empirical_percentiles({u: r["persistent_absence_pct"] for u, r in att_rows.items() if r["persistent_absence_pct"] is not None}, invert=True)
    p_susp = empirical_percentiles({u: r["suspension_rate"] for u, r in att_rows.items() if r["suspension_rate"] is not None}, invert=True)
    p_pexcl = empirical_percentiles({u: r["permanent_exclusion_rate"] for u, r in att_rows.items() if r["permanent_exclusion_rate"] is not None}, invert=True)

    # Pillar 4: Inclusion & Equity
    p_disadv_a8 = empirical_percentiles({u: r["disadv_a8"] for u, r in valid_ks4.items() if r["disadv_a8"] is not None})
    p_sen_a8 = empirical_percentiles({u: r["sen_a8"] for u, r in valid_ks4.items() if r["sen_a8"] is not None})
    p_gap = empirical_percentiles(
        {
            u: (r["non_disadv_a8"] - r["disadv_a8"])
            for u, r in valid_ks4.items()
            if r["non_disadv_a8"] is not None and r["disadv_a8"] is not None
        },
        invert=True,
    )

    # Pillar 5: Parent View (only where responses >= 20)
    valid_pv = {u: r for u, r in pv_rows.items() if r["responses"] >= MIN_PARENT_VIEW_RESPONSES}
    p_pv_rec = empirical_percentiles({u: r["recommend_pct"] for u, r in valid_pv.items() if r["recommend_pct"] is not None})
    p_pv_safe = empirical_percentiles({u: r["happy_safe_pct"] for u, r in valid_pv.items() if r["happy_safe_pct"] is not None})
    p_pv_bully = empirical_percentiles({u: r["bullying_handled_pct"] for u, r in valid_pv.items() if r["bullying_handled_pct"] is not None})

    # Pillar 6: Workforce & Financial Health
    p_ptr = empirical_percentiles({u: r["pupil_teacher_ratio"] for u, r in wf_rows.items() if r["pupil_teacher_ratio"] is not None}, invert=True)
    p_salary = empirical_percentiles({u: float(r["mean_teacher_salary"]) for u, r in wf_rows.items() if r["mean_teacher_salary"] is not None})
    p_sick = empirical_percentiles({u: r["avg_sick_days"] for u, r in wf_rows.items() if r["avg_sick_days"] is not None}, invert=True)
    p_supply = empirical_percentiles({u: float(r["supply_spend_per_pupil"]) for u, r in fin_rows.items() if r["supply_spend_per_pupil"] is not None}, invert=True)
    p_reserve = empirical_percentiles({u: float(r["revenue_reserve_gbp"]) for u, r in fin_rows.items() if r["revenue_reserve_gbp"] is not None})

    # --- Statistically Similar Schools Peer Matching (State-Funded Only) ---
    state_peer_candidates = []
    for s in schools:
        u = s["urn"]
        if s["sector"] != "state":
            continue
        if u not in demo_rows or u not in valid_ks4 or valid_ks4[u]["attainment_8"] is None:
            continue
        d = demo_rows[u]
        if d["fsm6_pct"] is None:
            continue
        state_peer_candidates.append(
            {
                "urn": u,
                "selective": s["admissions_policy"].startswith("Selective"),
                "a8": valid_ks4[u]["attainment_8"],
                "fsm6": d["fsm6_pct"],
                "idaci": d["idaci_score"] if d["idaci_score"] is not None else 0.2,
                "sen": (d["sen_support_pct"] or 0.0) + (d["ehcp_pct"] or 0.0),
                "eal": d["eal_pct"] if d["eal_pct"] is not None else 10.0,
                "log_cohort": math.log(max(valid_ks4[u]["cohort_size"] or 150, 10)),
            }
        )

    z_fsm = z_standardize({c["urn"]: c["fsm6"] for c in state_peer_candidates})
    z_idaci = z_standardize({c["urn"]: c["idaci"] for c in state_peer_candidates})
    z_sen = z_standardize({c["urn"]: c["sen"] for c in state_peer_candidates})
    z_eal = z_standardize({c["urn"]: c["eal"] for c in state_peer_candidates})
    z_coh = z_standardize({c["urn"]: c["log_cohort"] for c in state_peer_candidates})

    import heapq

    # Pre-pack tuples (urn, a8, z_fsm, z_idaci, z_sen, z_eal, z_coh) split by selective status
    pools: Dict[bool, List[Tuple[str, float, float, float, float, float, float]]] = {True: [], False: []}
    for c in state_peer_candidates:
        u = c["urn"]
        pools[c["selective"]].append(
            (u, c["a8"], z_fsm[u], z_idaci[u], z_sen[u], z_eal[u], z_coh[u])
        )

    peer_results: Dict[str, Tuple[float, float, List[str], str]] = {}
    for is_sel, pool in pools.items():
        if len(pool) < 2:
            continue
        k_eff = min(PEER_K, len(pool) - 1)
        group_label = "selective grammar" if is_sel else "non-selective"
        for u, ua8, uf, ui, us, ue, uc in pool:
            top_peers = heapq.nsmallest(
                k_eff,
                (
                    (
                        2.0 * (uf - of) ** 2
                        + 1.5 * (ui - oi) ** 2
                        + 1.0 * (us - os_) ** 2
                        + 1.0 * (ue - oe) ** 2
                        + 0.5 * (uc - oc) ** 2,
                        ou,
                        oa8,
                    )
                    for ou, oa8, of, oi, os_, oe, oc in pool
                    if ou != u
                ),
                key=lambda x: x[0],
            )
            peer_median = round(statistics.median([x[2] for x in top_peers]), 1)
            delta = round(ua8 - peer_median, 1)
            peer_urns = [x[1] for x in top_peers]
            direction = "above" if delta >= 0 else "below"
            summary = (
                f"{delta:+.1f} Attainment 8 points {direction} the median ({peer_median:.1f}) of "
                f"{len(top_peers)} statistically similar {group_label} peers matched on FSM6, IDACI, SEN, and EAL."
            )
            peer_results[u] = (delta, peer_median, peer_urns, summary)

    # --- Assemble & Write school_scores Atomically ---
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rows_to_upsert = []

    for s in schools:
        u = s["urn"]
        # P1 automatically uses Progress 8 if present in latest cohort, otherwise 2025/26 P8-pause weights
        has_live_p8 = u in p_p8
        if has_live_p8:
            p1 = weighted_average([(p_p8.get(u), 0.45), (p_a8.get(u), 0.30), (p_em5.get(u), 0.15), (p_ebacc.get(u), 0.10)])
        else:
            p1 = weighted_average([(p_a8.get(u), 0.45), (p_em5.get(u), 0.35), (p_ebacc.get(u), 0.20)])

        p2 = weighted_average([(p_ks4_dest.get(u), 0.35), (p_alevel.get(u), 0.35), (p_post18.get(u), 0.30)])
        p3 = weighted_average([(p_att.get(u), 0.35), (p_pa.get(u), 0.25), (p_susp.get(u), 0.25), (p_pexcl.get(u), 0.15)])
        p4 = weighted_average([(p_disadv_a8.get(u), 0.45), (p_sen_a8.get(u), 0.25), (p_gap.get(u), 0.30)])
        p5 = weighted_average([(p_pv_rec.get(u), 0.40), (p_pv_safe.get(u), 0.35), (p_pv_bully.get(u), 0.25)])
        p6 = weighted_average([(p_ptr.get(u), 0.25), (p_supply.get(u), 0.25), (p_salary.get(u), 0.20), (p_sick.get(u), 0.15), (p_reserve.get(u), 0.15)])

        if u in peer_results:
            delta, peer_med, peer_urns, summary = peer_results[u]
            peers_json = json.dumps(peer_urns)
        else:
            delta, peer_med, peers_json = None, None, "[]"
            summary = (
                "Independent school — state-only contextual peer matching (FSM6, SEN, IDACI) is not published by DfE."
                if s["sector"] == "independent"
                else "Insufficient intake or KS4 baseline data to compute statistically similar peers."
            )

        rows_to_upsert.append(
            (u, now_iso, p1, p2, p3, p4, p5, p6, delta, peer_med, peers_json, summary)
        )

    with conn:
        conn.execute("DELETE FROM school_scores;")
        conn.executemany(
            """
            INSERT INTO school_scores (
                urn, computed_at, p1_academic, p2_sixthform_dest, p3_attendance_behav,
                p4_inclusion, p5_parent_view, p6_workforce_finance,
                contextual_delta_a8, similar_peer_median_a8, similar_peers_json, peer_summary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            rows_to_upsert,
        )

    conn.close()
    return len(rows_to_upsert)


if __name__ == "__main__":
    count = compute_all_scores()
    print(f"Computed scores and contextual peers for {count} schools.")
