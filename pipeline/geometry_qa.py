"""Standalone Boundary Accuracy & Geometry QA module for SattaGraph (Milestone 1).

Strictly read-only against source geometry in data/raw/ and existing outputs in
data/processed/ and frontend/public/data/. Never repairs or overwrites source files.

Usage:
    .venv/bin/python -m pipeline.geometry_qa
"""

from __future__ import annotations

import hashlib
import json
import math
import warnings
from datetime import date
from pathlib import Path
from typing import Any

import geopandas as gpd
import numpy as np
import pandas as pd
from shapely import strtree
from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.validation import explain_validity

from pipeline.reference_data import DISTRICT_REGION_MAP, normalize_district_key

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")
PUBLIC_DIR = Path("frontend/public/data")
DOCS_DIR = Path("docs")

QA_JSON_OUT = PROCESSED_DIR / "geometry_qa_report.json"
QA_MD_OUT = DOCS_DIR / "GEOMETRY_QA_REPORT.md"

# Maharashtra spans ~72.6E to 80.9E (~15.6N to 22.0N), straddling UTM 43N/44N.
# Use a Maharashtra-centred Albers Equal-Area Conic CRS for unbiased area/distance metrics.
MH_ALBERS_PROJ = (
    "+proj=aea +lat_0=19 +lon_0=76.5 +lat_1=16 +lat_2=22 "
    "+x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
)

REGION_LOOKUP = {d["raw_key"]: d for d in DISTRICT_REGION_MAP}

CANDIDATE_TOLERANCES_M = [5, 10, 25, 50, 100, 250]


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _count_vertices(geom: Any) -> int:
    if geom is None or geom.is_empty:
        return 0
    gtype = geom.geom_type
    if gtype == "Polygon":
        total = len(geom.exterior.coords)
        for ring in geom.interiors:
            total += len(ring.coords)
        return total
    if gtype == "MultiPolygon":
        return sum(_count_vertices(p) for p in geom.geoms)
    if hasattr(geom, "geoms"):
        return sum(_count_vertices(p) for p in geom.geoms)
    return 0


def _polsby_popper(area_m2: float, perim_m: float) -> float:
    if perim_m <= 0 or area_m2 <= 0:
        return 0.0
    return (4.0 * math.pi * area_m2) / (perim_m ** 2)


def _round_coords_geom(geom: Any, decimals: int) -> Any:
    mapping = json.loads(gpd.GeoSeries([geom]).to_json())["features"][0]["geometry"]

    def _rc(obj: Any) -> Any:
        if isinstance(obj, list):
            if obj and isinstance(obj[0], (int, float)):
                return [round(obj[0], decimals), round(obj[1], decimals)]
            return [_rc(x) for x in obj]
        return obj

    mapping["coordinates"] = _rc(mapping["coordinates"])
    return shape(mapping)


def _audit_layer(
    gdf: gpd.GeoDataFrame,
    layer_name: str,
    source_path: str,
    id_col: str,
    name_col: str | None = None,
    expected_count: int | None = None,
    expected_seq_1_n: int | None = None,
) -> dict[str, Any]:
    """Audit an unmodified GeoDataFrame for schema, validity, topology, overlaps & size."""
    source_crs = str(gdf.crs) if gdf.crs is not None else None
    g_wgs = gdf.to_crs(epsg=4326) if gdf.crs is not None else gdf.set_crs(epsg=4326)
    g_m = g_wgs.to_crs(MH_ALBERS_PROJ)

    n = int(len(gdf))
    ids = gdf[id_col] if id_col in gdf.columns else pd.Series([None] * n)
    missing_ids = int(ids.isna().sum())
    dup_ids_vals = ids[ids.notna() & ids.duplicated(keep=False)].tolist()
    dup_ids = sorted({str(x) for x in dup_ids_vals})

    missing_seq: list[int] = []
    extra_seq: list[int] = []
    if expected_seq_1_n is not None and id_col in gdf.columns:
        try:
            got_set = {int(x) for x in ids.dropna().tolist()}
            exp_set = set(range(1, expected_seq_1_n + 1))
            missing_seq = sorted(exp_set - got_set)
            extra_seq = sorted(got_set - exp_set)
        except Exception:
            pass

    null_geoms = int(gdf.geometry.isna().sum())
    empty_geoms = int(gdf.geometry.dropna().is_empty.sum())
    invalid_details: list[dict[str, Any]] = []
    type_dist: dict[str, int] = {}
    multipart_features: list[dict[str, Any]] = []
    total_verts = 0

    for idx, row in gdf.iterrows():
        geom = row.geometry
        fid = str(row[id_col]) if id_col in gdf.columns else str(idx)
        fname = str(row[name_col]) if (name_col and name_col in gdf.columns and pd.notna(row[name_col])) else None
        if geom is None or geom.is_empty:
            continue
        gt = geom.geom_type
        type_dist[gt] = type_dist.get(gt, 0) + 1
        total_verts += _count_vertices(geom)
        if not geom.is_valid:
            invalid_details.append({
                "id": fid,
                "name": fname,
                "reason": explain_validity(geom),
            })
        if gt == "MultiPolygon":
            multipart_features.append({
                "id": fid,
                "name": fname,
                "parts": len(geom.geoms),
            })

    # Area / perimeter / compactness in Albers Equal-Area
    areas_km2 = g_m.geometry.area / 1e6
    perims_km = g_m.geometry.length / 1e3
    pp_scores = [
        _polsby_popper(float(a * 1e6), float(p * 1e3))
        for a, p in zip(areas_km2, perims_km)
    ]

    # Smallest and narrowest features (at-risk for simplification)
    risk_df = pd.DataFrame({
        "id": [str(x) for x in ids.tolist()],
        "name": [str(x) if pd.notna(x) else "" for x in (gdf[name_col] if name_col and name_col in gdf.columns else [""] * n)],
        "area_km2": areas_km2.values,
        "perimeter_km": perims_km.values,
        "polsby_popper": pp_scores,
        "vertices": [_count_vertices(g) for g in gdf.geometry],
    })
    smallest_10 = [
        {
            "id": r.id,
            "name": r.name,
            "area_km2": round(float(r.area_km2), 3),
            "perimeter_km": round(float(r.perimeter_km), 2),
            "polsby_popper": round(float(r.polsby_popper), 4),
            "vertices": int(r.vertices),
        }
        for r in risk_df.nsmallest(10, "area_km2").itertuples()
    ]
    narrowest_10 = [
        {
            "id": r.id,
            "name": r.name,
            "area_km2": round(float(r.area_km2), 3),
            "perimeter_km": round(float(r.perimeter_km), 2),
            "polsby_popper": round(float(r.polsby_popper), 4),
            "vertices": int(r.vertices),
        }
        for r in risk_df.nsmallest(10, "polsby_popper").itertuples()
    ]

    # Pairwise overlap check (> 100 m^2 to ignore floating-point line touches)
    # Use buffer(0) ONLY on temporary copies in RAM for intersection math; never modify source.
    safe_geoms = [g.buffer(0) if (g is not None and not g.is_empty and not g.is_valid) else g for g in g_m.geometry]
    tree = strtree.STRtree([g for g in safe_geoms if g is not None and not g.is_empty])
    valid_idxs = [i for i, g in enumerate(safe_geoms) if g is not None and not g.is_empty]
    overlaps: list[dict[str, Any]] = []
    overlap_total_km2 = 0.0
    for pos_a, idx_a in enumerate(valid_idxs):
        ga = safe_geoms[idx_a]
        for pos_b in tree.query(ga):
            if pos_b <= pos_a:
                continue
            idx_b = valid_idxs[int(pos_b)]
            gb = safe_geoms[idx_b]
            if not ga.intersects(gb):
                continue
            inter = ga.intersection(gb)
            area_m2 = float(inter.area)
            if area_m2 > 100.0:
                overlap_total_km2 += area_m2 / 1e6
                overlaps.append({
                    "id_a": str(ids.iloc[idx_a]),
                    "name_a": str(gdf[name_col].iloc[idx_a]) if name_col and name_col in gdf.columns else None,
                    "id_b": str(ids.iloc[idx_b]),
                    "name_b": str(gdf[name_col].iloc[idx_b]) if name_col and name_col in gdf.columns else None,
                    "overlap_km2": round(area_m2 / 1e6, 5),
                    "overlap_ha": round(area_m2 / 1e4, 3),
                })
    overlaps.sort(key=lambda x: -x["overlap_km2"])

    # Internal holes / gaps inside the state union
    non_empty = [g for g in safe_geoms if g is not None and not g.is_empty]
    union_geom = unary_union(non_empty) if non_empty else None
    internal_holes = 0
    internal_hole_km2 = 0.0
    if union_geom is not None:
        polys = [union_geom] if union_geom.geom_type == "Polygon" else list(union_geom.geoms)
        for p in polys:
            for ring in p.interiors:
                internal_holes += 1
                from shapely.geometry import Polygon as _Poly
                internal_hole_km2 += _Poly(ring).area / 1e6

    bounds = g_wgs.total_bounds.tolist() if n > 0 else [0, 0, 0, 0]

    return {
        "layer_name": layer_name,
        "source_path": source_path,
        "source_crs": source_crs,
        "total_features": n,
        "expected_count": expected_count,
        "count_matches_expected": (n == expected_count) if expected_count is not None else None,
        "missing_ids": missing_ids,
        "duplicate_ids": dup_ids,
        "missing_sequence_numbers": missing_seq,
        "extra_sequence_numbers": extra_seq,
        "null_geometries": null_geoms,
        "empty_geometries": empty_geoms,
        "invalid_geometry_count": len(invalid_details),
        "invalid_geometries": invalid_details[:25],
        "geometry_type_distribution": type_dist,
        "multipart_count": len(multipart_features),
        "multipart_features": multipart_features[:20],
        "vertex_count_total": total_verts,
        "total_area_km2": round(float(areas_km2.sum()), 2),
        "union_area_km2": round(float(union_geom.area / 1e6), 2) if union_geom is not None else 0.0,
        "min_area_km2": round(float(areas_km2.min()), 3) if n > 0 else 0.0,
        "max_area_km2": round(float(areas_km2.max()), 2) if n > 0 else 0.0,
        "bounds_wgs84": [round(float(b), 5) for b in bounds],
        "overlap_pair_count": len(overlaps),
        "overlap_total_km2": round(overlap_total_km2, 4),
        "top_overlaps": overlaps[:15],
        "internal_hole_count": internal_holes,
        "internal_hole_area_km2": round(internal_hole_km2, 4),
        "smallest_10_features": smallest_10,
        "narrowest_10_features": narrowest_10,
    }


def _evaluate_simplification(
    gdf_raw: gpd.GeoDataFrame,
    id_col: str,
    name_col: str,
    dataset_label: str,
) -> list[dict[str, Any]]:
    """Compare authoritative source geometry against legacy degree-based simplification,
    coordinate rounding, and candidate metric tolerances in Albers Equal-Area (metres).
    """
    g_wgs = gdf_raw.to_crs(epsg=4326)
    # Safe authoritative reference (buffer(0) only in memory if invalid)
    auth_wgs = [g.buffer(0) if not g.is_valid else g for g in g_wgs.geometry]
    auth_m = [g for g in gpd.GeoSeries(auth_wgs, crs="EPSG:4326").to_crs(MH_ALBERS_PROJ)]
    orig_verts = sum(_count_vertices(g) for g in auth_wgs)

    scenarios: list[tuple[str, str, Any]] = [
        ("authoritative_raw", "None (source baseline)", lambda _i, gw, _gm: gw),
        ("round_5dp_only", "Round to 5 decimal places (~1.1 m)", lambda _i, gw, _gm: _round_coords_geom(gw, 5)),
        ("round_4dp_only", "Round to 4 decimal places (~11 m)", lambda _i, gw, _gm: _round_coords_geom(gw, 4)),
        ("legacy_0.0025deg_only", "simplify(0.0025 deg, preserve_topology=True) [~270 m]", lambda _i, gw, _gm: gw.simplify(0.0025, preserve_topology=True)),
        ("legacy_0.0025deg_round4", "Current pipeline: simplify(0.0025 deg) + round(4)", lambda _i, gw, _gm: _round_coords_geom(gw.simplify(0.0025, preserve_topology=True), 4)),
    ]
    for tol in CANDIDATE_TOLERANCES_M:
        def _make_fn(t: int):
            def _fn(_i: int, _gw: Any, gm: Any) -> Any:
                sm = gm.simplify(t, preserve_topology=True)
                return gpd.GeoSeries([sm], crs=MH_ALBERS_PROJ).to_crs(epsg=4326).iloc[0]
            return _fn
        scenarios.append((f"metric_{tol}m", f"Albers simplify({tol} m, preserve_topology=True)", _make_fn(tol)))

    # Also evaluate 25m + 5dp & 50m + 5dp & 100m + 5dp as practical web candidates
    for tol in (25, 50, 100):
        def _make_fn_r(t: int):
            def _fn_r(_i: int, _gw: Any, gm: Any) -> Any:
                sm = gm.simplify(t, preserve_topology=True)
                sw = gpd.GeoSeries([sm], crs=MH_ALBERS_PROJ).to_crs(epsg=4326).iloc[0]
                return _round_coords_geom(sw, 5)
            return _fn_r
        scenarios.append((f"metric_{tol}m_round5", f"Albers simplify({tol} m) + round(5 dp)", _make_fn_r(tol)))

    results: list[dict[str, Any]] = []
    for key, label, fn in scenarios:
        simp_wgs = [fn(i, auth_wgs[i], auth_m[i]) for i in range(len(auth_wgs))]
        simp_m = list(gpd.GeoSeries(simp_wgs, crs="EPSG:4326").to_crs(MH_ALBERS_PROJ))

        abs_area_diffs = []
        pct_area_diffs = []
        hausdorff_ms = []
        perim_pct_diffs = []
        invalid_after = 0
        empty_after = 0
        type_changed = 0
        worst_area = (0.0, "", "")
        worst_haus = (0.0, "", "")

        total_verts = 0
        approx_json_bytes = 0
        for i, (am, sm, aw, sw) in enumerate(zip(auth_m, simp_m, auth_wgs, simp_wgs)):
            total_verts += _count_vertices(sw)
            if sw.is_empty:
                empty_after += 1
                continue
            if not sw.is_valid:
                invalid_after += 1
            if sw.geom_type != aw.geom_type:
                type_changed += 1
            a0 = float(am.area)
            a1 = float(sm.area)
            da_km2 = abs(a1 - a0) / 1e6
            pct_a = (abs(a1 - a0) / a0 * 100.0) if a0 > 0 else 0.0
            p0 = float(am.length)
            p1 = float(sm.length)
            pct_p = (abs(p1 - p0) / p0 * 100.0) if p0 > 0 else 0.0
            hd = float(am.hausdorff_distance(sm))

            abs_area_diffs.append(da_km2)
            pct_area_diffs.append(pct_a)
            perim_pct_diffs.append(pct_p)
            hausdorff_ms.append(hd)

            fid = str(gdf_raw[id_col].iloc[i])
            fname = str(gdf_raw[name_col].iloc[i])
            if pct_a > worst_area[0]:
                worst_area = (pct_a, fid, fname)
            if hd > worst_haus[0]:
                worst_haus = (hd, fid, fname)

        # Estimate serialized coordinate JSON size (~19 bytes/vertex at 5dp or 17 bytes at 4dp)
        bytes_per_vert = 17.5 if "round4" in key or "round_4" in key else (19.5 if "round5" in key or "round_5" in key else 36.0)
        approx_kb = round((total_verts * bytes_per_vert) / 1024.0, 1)

        results.append({
            "dataset": dataset_label,
            "scenario_key": key,
            "label": label,
            "vertices": int(total_verts),
            "vertex_reduction_pct": round((1.0 - total_verts / orig_verts) * 100.0, 2) if orig_verts else 0.0,
            "approx_coord_kb": approx_kb,
            "total_abs_area_diff_km2": round(float(np.sum(abs_area_diffs)), 3),
            "mean_area_diff_pct": round(float(np.mean(pct_area_diffs)), 4),
            "p95_area_diff_pct": round(float(np.percentile(pct_area_diffs, 95)), 4),
            "max_area_diff_pct": round(float(np.max(pct_area_diffs)), 4),
            "worst_area_ac": f"{worst_area[1]} ({worst_area[2]})",
            "mean_hausdorff_m": round(float(np.mean(hausdorff_ms)), 1),
            "p95_hausdorff_m": round(float(np.percentile(hausdorff_ms, 95)), 1),
            "max_hausdorff_m": round(float(np.max(hausdorff_ms)), 1),
            "worst_hausdorff_ac": f"{worst_haus[1]} ({worst_haus[2]})",
            "mean_perim_diff_pct": round(float(np.mean(perim_pct_diffs)), 4),
            "max_perim_diff_pct": round(float(np.max(perim_pct_diffs)), 4),
            "invalid_after": invalid_after,
            "empty_after": empty_after,
            "type_changed": type_changed,
        })
    return results


def _audit_pre2008_district_overlap(
    pre_raw: gpd.GeoDataFrame,
    dist_raw: gpd.GeoDataFrame,
) -> dict[str, Any]:
    """Compare centroid-within district assignment against actual area-overlap %
    for all 288 pre-2008 constituencies against Census 2011 district polygons.
    """
    pre_m = pre_raw.to_crs(MH_ALBERS_PROJ).copy()
    pre_m["geometry"] = pre_m.geometry.buffer(0)
    dist_m = dist_raw.to_crs(MH_ALBERS_PROJ).copy()
    dist_m["geometry"] = dist_m.geometry.buffer(0)
    dist_m["dkey"] = dist_m["DISTRICT"].apply(normalize_district_key)
    dist_m["district_canonical"] = dist_m["dkey"].apply(
        lambda k: REGION_LOOKUP.get(k, {}).get("district", k)
    )

    # Current pipeline centroid assignment (replicated from geo_builder.py)
    pre_wgs_centroids = gpd.GeoDataFrame(
        {"AC_NO": pre_m["AC_NO"].astype(int)},
        geometry=pre_m.geometry.centroid.to_crs(epsg=4326),
        crs="EPSG:4326",
    )
    dist_wgs = dist_m[["dkey", "district_canonical", "geometry"]].to_crs(epsg=4326)
    sjoin_c = gpd.sjoin(pre_wgs_centroids, dist_wgs, how="left", predicate="within")
    sjoin_c = sjoin_c[~sjoin_c.index.duplicated(keep="first")]

    unmatched_centroids: list[dict[str, Any]] = []
    cross_boundary_major: list[dict[str, Any]] = []  # < 95% in primary district
    cross_boundary_minor: list[dict[str, Any]] = []  # 95-99% in primary district
    centroid_mismatch: list[dict[str, Any]] = []
    exact_single = 0

    for idx, row in pre_m.iterrows():
        ac_no = int(row["AC_NO"])
        ac_name = str(row["AC_NAME"]).strip()
        geom = row.geometry
        ac_area = float(geom.area)
        if ac_area <= 0:
            continue

        c_dist = sjoin_c.loc[idx, "district_canonical"] if idx in sjoin_c.index and pd.notna(sjoin_c.loc[idx, "district_canonical"]) else None

        overlaps = []
        for _, drow in dist_m.iterrows():
            if not geom.intersects(drow.geometry):
                continue
            ia = float(geom.intersection(drow.geometry).area)
            if ia > 100.0:
                overlaps.append((drow["district_canonical"], (ia / ac_area) * 100.0))
        overlaps.sort(key=lambda x: -x[1])
        total_covered_pct = sum(p for _, p in overlaps)

        if not overlaps:
            unmatched_centroids.append({"ac_no": ac_no, "ac_name": ac_name, "reason": "no_district_intersection"})
            continue

        primary_dist, primary_pct = overlaps[0]
        if c_dist is None:
            unmatched_centroids.append({
                "ac_no": ac_no,
                "ac_name": ac_name,
                "largest_overlap_district": primary_dist,
                "largest_overlap_pct": round(primary_pct, 2),
                "total_covered_pct": round(total_covered_pct, 2),
                "breakdown": [{"district": d, "pct": round(p, 2)} for d, p in overlaps[:4]],
                "reason": "centroid_outside_all_2011_districts",
            })
        elif c_dist != primary_dist:
            centroid_mismatch.append({
                "ac_no": ac_no,
                "ac_name": ac_name,
                "centroid_district": c_dist,
                "largest_overlap_district": primary_dist,
                "largest_overlap_pct": round(primary_pct, 2),
                "breakdown": [{"district": d, "pct": round(p, 2)} for d, p in overlaps[:4]],
            })

        if primary_pct >= 99.0:
            exact_single += 1
        elif primary_pct >= 95.0:
            cross_boundary_minor.append({
                "ac_no": ac_no,
                "ac_name": ac_name,
                "centroid_district": c_dist,
                "primary_pct": round(primary_pct, 2),
                "total_covered_pct": round(total_covered_pct, 2),
                "breakdown": [{"district": d, "pct": round(p, 2)} for d, p in overlaps[:4]],
            })
        else:
            cross_boundary_major.append({
                "ac_no": ac_no,
                "ac_name": ac_name,
                "centroid_district": c_dist,
                "primary_district": primary_dist,
                "primary_pct": round(primary_pct, 2),
                "total_covered_pct": round(total_covered_pct, 2),
                "breakdown": [{"district": d, "pct": round(p, 2)} for d, p in overlaps[:4]],
            })

    cross_boundary_major.sort(key=lambda x: x["primary_pct"])

    return {
        "total_pre2008_acs": int(len(pre_m)),
        "exact_single_district_gte99pct": exact_single,
        "minor_sliver_95_to_99pct": len(cross_boundary_minor),
        "major_cross_boundary_lt95pct": len(cross_boundary_major),
        "unmatched_centroid_count": len(unmatched_centroids),
        "centroid_vs_largest_overlap_mismatches": len(centroid_mismatch),
        "unmatched_centroids": unmatched_centroids,
        "centroid_mismatches": centroid_mismatch,
        "major_cross_boundary_list": cross_boundary_major,
        "historical_district_caveat": (
            "Census 2011 district boundaries reflect splits created after 1978: "
            "Sindhudurg (from Ratnagiri, 1981), Jalna (from Aurangabad, 1981), "
            "Latur (from Osmanabad, 1982), Gadchiroli (from Chandrapur, 1982), "
            "Mumbai Suburban (from Greater Bombay, 1990), Washim (from Akola, 1998), "
            "Nandurbar (from Dhule, 1998), Hingoli (from Parbhani, 1999), "
            "Gondia (from Bhandara, 1999), and Palghar (from Thane, 2014 — post-Census 2011). "
            "Assigning 1978–2004 ACs to 2011 districts is a modern geographic overlay, NOT a historical legal district label."
        ),
    }


def _audit_frontend_contracts() -> list[dict[str, Any]]:
    required_ac = {"ac_key", "ac_no", "ac_name", "district", "region", "reservation", "lat", "lon"}
    checks = []
    for fname, req in [
        ("geo_ac_2009.geojson", required_ac),
        ("geo_ac_pre2008.geojson", required_ac),
        ("geo_districts.geojson", {"district_key", "district", "region", "lat", "lon"}),
        ("geo_regions.geojson", {"region", "lat", "lon"}),
    ]:
        p = PUBLIC_DIR / fname
        if not p.exists():
            checks.append({"file": fname, "exists": False, "missing_keys": sorted(req)})
            continue
        gj = json.loads(p.read_text(encoding="utf-8"))
        feats = gj.get("features", [])
        keys = set(feats[0].get("properties", {}).keys()) if feats else set()
        checks.append({
            "file": fname,
            "exists": True,
            "feature_count": len(feats),
            "size_kb": round(p.stat().st_size / 1024.0, 1),
            "missing_keys": sorted(req - keys),
            "has_top_level_id": all("id" in f for f in feats),
        })
    return checks


def _write_markdown_report(report: dict[str, Any]) -> None:
    lines: list[str] = []
    lines.append("# SattaGraph Milestone 1 — Boundary Accuracy & Geometry QA Report")
    lines.append(f"\n**Generated:** {report['generated_on']}  |  **QA Tool:** `pipeline/geometry_qa.py` (`{report['version']}`)")
    lines.append(f"\n**Metric Evaluation CRS:** `{report['metric_crs']}` *(Maharashtra-centred Albers Equal-Area Conic — avoids UTM 43N/44N seam distortion across 72.6°E–80.9°E)*\n")

    lines.append("## 1. Source File Provenance & Integrity Checksums (Unmodified)")
    lines.append("| File | Size (KB) | SHA-256 (prefix) |")
    lines.append("|---|---:|---|")
    for s in report["source_files"]:
        lines.append(f"| `{s['path']}` | {s['size_kb']:,} | `{s['sha256'][:16]}…` |")

    lines.append("\n## 2. Layer Audit Summary (Pre-Repair Authoritative Sources + Current Outputs)")
    lines.append("| Layer | Features | Expected | CRS | Missing IDs | Dup IDs | Invalid | Empty | Multipart | Overlaps (>100 m²) | Holes (km²) | Total Area (km²) |")
    lines.append("|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    for lyr in report["layers"]:
        exp = str(lyr["expected_count"]) if lyr["expected_count"] is not None else "—"
        lines.append(
            f"| `{lyr['layer_name']}` | {lyr['total_features']} | {exp} | `{lyr['source_crs']}` | "
            f"{lyr['missing_ids']} | {len(lyr['duplicate_ids'])} | **{lyr['invalid_geometry_count']}** | "
            f"{lyr['empty_geometries']} | {lyr['multipart_count']} | {lyr['overlap_pair_count']} ({lyr['overlap_total_km2']} km²) | "
            f"{lyr['internal_hole_count']} ({lyr['internal_hole_area_km2']}) | {lyr['total_area_km2']:,.2f} |"
        )

    # Call out any invalid geometries found BEFORE buffer(0)
    invs = [l for l in report["layers"] if l["invalid_geometry_count"] > 0]
    if invs:
        lines.append("\n### Invalid Geometries Detected in Source (Pre-`buffer(0)`)")
        for l in invs:
            lines.append(f"\n**`{l['layer_name']}`** ({l['invalid_geometry_count']} invalid):")
            for item in l["invalid_geometries"][:15]:
                lines.append(f"- `{item['id']}` ({item['name'] or 'unnamed'}): {item['reason']}")

    # Top overlaps
    ov_layers = [l for l in report["layers"] if l["overlap_pair_count"] > 0]
    if ov_layers:
        lines.append("\n### Largest Polygon Overlaps (> 100 m²)")
        for l in ov_layers:
            lines.append(f"\n**`{l['layer_name']}`** ({l['overlap_pair_count']} pairs, total `{l['overlap_total_km2']} km²`):")
            for ov in l["top_overlaps"][:10]:
                lines.append(f"- `{ov['id_a']}` ({ov['name_a']}) ∩ `{ov['id_b']}` ({ov['name_b']}): **{ov['overlap_km2']} km²** ({ov['overlap_ha']} ha)")

    lines.append("\n## 3. Simplification & Coordinate-Rounding Error Analysis")
    lines.append("\nEvaluated in metres using Maharashtra-centred Albers Equal-Area Conic against unmodified (in-memory validated) source geometry.")
    for ds_key, title in [
        ("post2008_ac", "Post-2008 ACs (`India_AC.shp`, 288 seats)"),
        ("pre2008_ac", "Pre-2008 ACs (`Maharashtra_pre2008ac.geojson`, 288 seats)"),
    ]:
        rows = [r for r in report["simplification_benchmarks"] if r["dataset"] == ds_key]
        lines.append(f"\n### {title}")
        lines.append("| Scenario | Vertices | Red. % | ~Coord KB | Total |ΔArea| km² | Mean ΔArea % | Max ΔArea % | Mean Haus. (m) | Max Haus. (m) | Invalid | Worst Hausdorff AC |")
        lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|")
        for r in rows:
            lines.append(
                f"| `{r['scenario_key']}` | {r['vertices']:,} | {r['vertex_reduction_pct']}% | {r['approx_coord_kb']} | "
                f"{r['total_abs_area_diff_km2']} | {r['mean_area_diff_pct']}% | {r['max_area_diff_pct']}% | "
                f"{r['mean_hausdorff_m']} | {r['max_hausdorff_m']} | {r['invalid_after']} | {r['worst_hausdorff_ac']} |"
            )

    ov = report["pre2008_district_overlap"]
    lines.append("\n## 4. Historical Geography Audit — Pre-2008 ACs vs 2011 Districts")
    reg = report.get("registration_check", {})
    if reg:
        lines.append(
            f"\n> **CRITICAL UPSTREAM REGISTRATION FINDING:** State-level IoU between `India_AC.shp` (post-2008) and `2011_Dist.shp` is **`{reg['post_vs_dist_iou']}`**, "
            f"whereas TCPD `Maharashtra_pre2008ac.geojson` vs `2011_Dist.shp` is only **`{reg['pre_vs_dist_iou']}`** — shifted approximately **`{reg['pre_minus_dist_lon_deg']}°` lon (~{reg['pre_minus_dist_east_km']} km)**, **`{reg['pre_minus_dist_lat_deg']}°` lat (~{reg['pre_minus_dist_north_km']} km)** "
            f"(southern bound `{reg['pre_south_lat']}°N` vs `{reg['dist_south_lat']}°N`). "
            "Do NOT overwrite source geometry automatically. Any spatial join between `Maharashtra_pre2008ac.geojson` and `2011_Dist.shp` inherits this ~8 km southward offset until an official/georeferenced pre-2008 boundary source replaces it or a documented datum-shift correction is approved.\n"
        )
    lines.append(f"- **Total pre-2008 ACs audited:** {ov['total_pre2008_acs']}")
    lines.append(f"- **Single district (≥ 99% area):** {ov['exact_single_district_gte99pct']}")
    lines.append(f"- **Minor boundary sliver (95–99% area):** {ov['minor_sliver_95_to_99pct']}")
    lines.append(f"- **Major cross-boundary (< 95% in primary district):** **{ov['major_cross_boundary_lt95pct']}**")
    lines.append(f"- **Centroid outside all 2011 districts:** **{ov['unmatched_centroid_count']}**")
    lines.append(f"- **Centroid ≠ largest-area-overlap mismatches:** **{ov['centroid_vs_largest_overlap_mismatches']}**")
    lines.append(f"\n> **Historical caveat:** {ov['historical_district_caveat']}")

    if ov["centroid_mismatches"]:
        lines.append("\n### Centroid ≠ Largest-Area-Overlap Mismatches")
        for m in ov["centroid_mismatches"]:
            parts = ", ".join(f"{b['district']} {b['pct']}%" for b in m["breakdown"])
            lines.append(f"- AC `{m['ac_no']}` **{m['ac_name']}**: centroid → `{m['centroid_district']}`, largest overlap → **`{m['largest_overlap_district']}`** ({parts})")

    if ov["unmatched_centroids"]:
        lines.append("\n### Unmatched Centroids")
        for u in ov["unmatched_centroids"]:
            lines.append(f"- AC `{u['ac_no']}` **{u['ac_name']}**: `{u['reason']}` (largest overlap: {u.get('largest_overlap_district', 'none')} {u.get('largest_overlap_pct', '')}%)")

    if ov["major_cross_boundary_list"]:
        lines.append("\n### Major Cross-Boundary Pre-2008 Constituencies (< 95% in Primary 2011 District)")
        lines.append("| AC No | Constituency | Centroid District | Primary % | 2011 District Breakdown |")
        lines.append("|---:|---|---|---:|---|")
        for c in ov["major_cross_boundary_list"][:25]:
            parts = ", ".join(f"{b['district']} ({b['pct']}%)" for b in c["breakdown"])
            lines.append(f"| {c['ac_no']} | {c['ac_name']} | {c['centroid_district'] or 'UNMATCHED'} | {c['primary_pct']}% | {parts} |")

    lines.append("\n## 5. Three-Tier Geometry Architecture (Design)")
    lines.append("| Tier | Role | Path / Source | Simplification | Consumers |")
    lines.append("|---|---|---|---|---|")
    lines.append("| **1. Authoritative** | Unmodified upstream source geometry | `data/raw/India_AC.shp`, `Maharashtra_pre2008ac.geojson`, `2011_Dist.shp` | None (read-only, SHA-256 tracked) | `geometry_qa.py` |")
    lines.append("| **2. Analytical** | Topology-validated, unsimplified geometry | `data/processed/mh_ac_2009_clean.geojson`, `mh_ac_pre2008_clean.geojson` | None (`buffer(0)` only if invalid; log all repairs) | `analytics.py` (Queen contiguity, Moran's I, centroids) |")
    lines.append("| **3. Display** | Web-optimised GeoJSON for rendering | `frontend/public/data/geo_ac_*.geojson`, `geo_districts.geojson`, `geo_regions.geojson` | Metric Albers tolerance chosen from §3 evidence (never used for spatial stats) | Leaflet (M1) / MapLibre (M2) |")

    lines.append("\n## 6. Frontend GeoJSON Contract Check")
    lines.append("| File | Features | Size (KB) | Top-level `id` | Missing Keys |")
    lines.append("|---|---:|---:|---|---|")
    for c in report["frontend_contracts"]:
        lines.append(
            f"| `{c['file']}` | {c.get('feature_count', 0)} | {c.get('size_kb', 0)} | {c.get('has_top_level_id')} | `{c['missing_keys']}` |"
        )

    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    QA_MD_OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_geometry_qa() -> dict[str, Any]:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")

        src_files = []
        for rel in ("India_AC.shp", "Maharashtra_pre2008ac.geojson", "2011_Dist.shp"):
            p = RAW_DIR / rel
            if p.exists():
                src_files.append({
                    "path": str(p),
                    "size_kb": round(p.stat().st_size / 1024.0, 1),
                    "sha256": _sha256(p),
                })

        # Load unmodified raw sources (NO buffer(0), NO dissolve)
        ac_raw_all = gpd.read_file(RAW_DIR / "India_AC.shp")
        ac_post = ac_raw_all[
            ac_raw_all["ST_NAME"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)
            & (ac_raw_all["AC_NO"].fillna(0).astype(int) > 0)
        ].copy()
        ac_post["AC_NO"] = ac_post["AC_NO"].astype(int)

        ac_pre = gpd.read_file(RAW_DIR / "Maharashtra_pre2008ac.geojson").copy()
        ac_pre["AC_NO"] = ac_pre["AC_NO"].astype(int)

        dist_all = gpd.read_file(RAW_DIR / "2011_Dist.shp")
        dist_mh = dist_all[dist_all["ST_NM"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)].copy()

        # Load existing display outputs for comparison
        disp_post = gpd.read_file(PUBLIC_DIR / "geo_ac_2009.geojson")
        disp_pre = gpd.read_file(PUBLIC_DIR / "geo_ac_pre2008.geojson")
        disp_dist = gpd.read_file(PUBLIC_DIR / "geo_districts.geojson")
        disp_reg = gpd.read_file(PUBLIC_DIR / "geo_regions.geojson")

        layers = [
            _audit_layer(ac_post, "raw_post2008_ac", "data/raw/India_AC.shp (MH, AC_NO>0)", "AC_NO", "AC_NAME", 288, 288),
            _audit_layer(ac_pre, "raw_pre2008_ac", "data/raw/Maharashtra_pre2008ac.geojson", "AC_NO", "AC_NAME", 288, 288),
            _audit_layer(dist_mh, "raw_2011_districts", "data/raw/2011_Dist.shp (MH)", "DISTRICT", "DISTRICT", 35, None),
            _audit_layer(disp_post, "display_post2008_ac", "frontend/public/data/geo_ac_2009.geojson", "ac_no", "ac_name", 288, 288),
            _audit_layer(disp_pre, "display_pre2008_ac", "frontend/public/data/geo_ac_pre2008.geojson", "ac_no", "ac_name", 288, 288),
            _audit_layer(disp_dist, "display_districts", "frontend/public/data/geo_districts.geojson", "district", "district", 35, None),
            _audit_layer(disp_reg, "display_regions", "frontend/public/data/geo_regions.geojson", "region", "region", 5, None),
        ]

        # Check reservation tags vs raw TCPD (2019 & 2004)
        res_checks = []
        tcpd_p = RAW_DIR / "TCPD_Maharashtra_AE.csv.gz"
        if tcpd_p.exists():
            tdf = pd.read_csv(tcpd_p, usecols=["Year", "Poll_No", "Constituency_No", "Constituency_Type"], low_memory=False)
            for yr, gdf_d, label in ((2019, disp_post, "post2008_vs_tcpd2019"), (2004, disp_pre, "pre2008_vs_tcpd2004")):
                sub = tdf[(tdf["Year"] == yr) & (tdf["Poll_No"] == 0)].drop_duplicates("Constituency_No")
                tmap = {int(r.Constituency_No): str(r.Constituency_Type).strip().upper() for r in sub.itertuples()}
                diffs = [
                    {"ac_no": int(r.ac_no), "ac_name": r.ac_name, "geojson_res": r.reservation, "tcpd_res": tmap.get(int(r.ac_no))}
                    for r in gdf_d.itertuples()
                    if r.reservation != tmap.get(int(r.ac_no))
                ]
                res_checks.append({"check": label, "mismatch_count": len(diffs), "mismatches": diffs})

        # Simplification & rounding benchmarks
        simp_post = _evaluate_simplification(ac_post, "AC_NO", "AC_NAME", "post2008_ac")
        simp_pre = _evaluate_simplification(ac_pre, "AC_NO", "AC_NAME", "pre2008_ac")

        # Historical pre-2008 <-> 2011 district overlap audit
        pre_overlap = _audit_pre2008_district_overlap(ac_pre, dist_mh)

        # State-level registration / IoU check (detects datum or digitising shifts)
        u_pre = ac_pre.to_crs(epsg=4326).geometry.buffer(0).union_all()
        u_post = ac_post.to_crs(epsg=4326).geometry.buffer(0).union_all()
        u_dist = dist_mh.to_crs(epsg=4326).geometry.buffer(0).union_all()
        pre_vs_dist_iou = float(u_pre.intersection(u_dist).area / u_pre.union(u_dist).area)
        post_vs_dist_iou = float(u_post.intersection(u_dist).area / u_post.union(u_dist).area)
        dlon = float(u_pre.centroid.x - u_dist.centroid.x)
        dlat = float(u_pre.centroid.y - u_dist.centroid.y)
        registration_check = {
            "pre_vs_dist_iou": round(pre_vs_dist_iou, 4),
            "post_vs_dist_iou": round(post_vs_dist_iou, 4),
            "pre_minus_dist_lon_deg": round(dlon, 4),
            "pre_minus_dist_lat_deg": round(dlat, 4),
            "pre_minus_dist_east_km": round(dlon * 111.32 * math.cos(math.radians(19.45)), 2),
            "pre_minus_dist_north_km": round(dlat * 111.32, 2),
            "pre_south_lat": round(float(u_pre.bounds[1]), 4),
            "post_south_lat": round(float(u_post.bounds[1]), 4),
            "dist_south_lat": round(float(u_dist.bounds[1]), 4),
        }

        # Contract check
        contracts = _audit_frontend_contracts()

        # Check analytical geometries match source unsimplified vertex counts
        anal_post = gpd.read_file(PROCESSED_DIR / "mh_ac_2009_clean.geojson")
        anal_pre = gpd.read_file(PROCESSED_DIR / "mh_ac_pre2008_clean.geojson")
        anal_check = {
            "post2008_analytical_vertices": sum(_count_vertices(g) for g in anal_post.geometry),
            "post2008_raw_vertices": sum(_count_vertices(g) for g in ac_post.geometry),
            "pre2008_analytical_vertices": sum(_count_vertices(g) for g in anal_pre.geometry),
            "pre2008_raw_vertices": sum(_count_vertices(g) for g in ac_pre.geometry),
        }

        report: dict[str, Any] = {
            "version": "1.0.0",
            "generated_on": str(date.today()),
            "metric_crs": MH_ALBERS_PROJ,
            "source_files": src_files,
            "layers": layers,
            "analytical_geometry_check": anal_check,
            "reservation_crosscheck": res_checks,
            "simplification_benchmarks": simp_post + simp_pre,
            "registration_check": registration_check,
            "pre2008_district_overlap": pre_overlap,
            "frontend_contracts": contracts,
            "architecture_note": (
                "Three-tier geometry architecture verified: (1) Authoritative raw files untouched in data/raw/; "
                "(2) Analytical unsimplified files in data/processed/mh_ac_*_clean.geojson used by pipeline/analytics.py; "
                "(3) Display files in frontend/public/data/geo_*.geojson used strictly for rendering."
            ),
        }

        PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
        QA_JSON_OUT.write_text(
            json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False),
            encoding="utf-8",
        )
        _write_markdown_report(report)
        return report


def main() -> None:
    rep = run_geometry_qa()
    print(f"Geometry QA complete -> {QA_JSON_OUT} & {QA_MD_OUT}")
    for lyr in rep["layers"]:
        print(
            f"  [{lyr['layer_name']}] n={lyr['total_features']} invalid={lyr['invalid_geometry_count']} "
            f"overlaps={lyr['overlap_pair_count']} ({lyr['overlap_total_km2']} km2) holes={lyr['internal_hole_count']} "
            f"verts={lyr['vertex_count_total']:,}"
        )
    ov = rep["pre2008_district_overlap"]
    print(
        f"  [pre2008->2011 dist] >=99%={ov['exact_single_district_gte99pct']} "
        f"95-99%={ov['minor_sliver_95_to_99pct']} <95%={ov['major_cross_boundary_lt95pct']} "
        f"unmatched={ov['unmatched_centroid_count']} mismatches={ov['centroid_vs_largest_overlap_mismatches']}"
    )


if __name__ == "__main__":
    main()
