"""Geospatial processor for BOTH pre-2008 (TCPD) and post-2008 (DataMeet) Maharashtra boundaries."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import geopandas as gpd
from shapely.ops import unary_union

from pipeline.reference_data import DISTRICT_REGION_MAP, normalize_district_key

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")

REGION_LOOKUP = {d["raw_key"]: d for d in DISTRICT_REGION_MAP}

# Maharashtra-centred Albers Equal-Area Conic (matches pipeline/geometry_qa.py)
# Avoids UTM 43N/44N seam distortion across 72.6E-80.9E.
MH_ALBERS_PROJ = (
    "+proj=aea +lat_0=19 +lon_0=76.5 +lat_1=16 +lat_2=22 "
    "+x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
)
# Keep shared constituency/district edges intact in display GeoJSON.
# Independent per-feature simplification creates measurable overlaps/gaps.
DISPLAY_AC_TOL_M = 0.0
DISPLAY_AGG_TOL_M = 0.0
DISPLAY_COORD_DP = 5


def _centroids_wgs84(gdf: gpd.GeoDataFrame) -> gpd.GeoSeries:
    """Calculate polygon centroids in the same metric CRS used by geometry QA."""
    metric = gdf.to_crs(MH_ALBERS_PROJ)
    return metric.geometry.centroid.to_crs(epsg=4326)


def _clean_ac_name(raw_name: str) -> tuple[str, str]:
    """Return (clean_name, reservation_status) from DataMeet AC_NAME."""
    s = str(raw_name or "").strip()
    res = "GEN"
    if re.search(r"\(SC\)", s, re.I):
        res = "SC"
        s = re.sub(r"\s*\(SC\)", "", s, flags=re.I)
    elif re.search(r"\(ST\)", s, re.I):
        res = "ST"
        s = re.sub(r"\s*\(ST\)", "", s, flags=re.I)
    s = re.sub(r"\s+", " ", s).strip()
    return s, res


def _round_coords(obj: Any, dp: int = DISPLAY_COORD_DP) -> Any:
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(obj[0], dp), round(obj[1], dp)]
        return [_round_coords(x, dp) for x in obj]
    return obj


def _simplify_metric_to_geojson(geom_wgs84: Any, tol_m: float, dp: int = DISPLAY_COORD_DP) -> dict[str, Any]:
    """Prepare display geometry without damaging shared source boundaries.

    A zero-tolerance display layer must retain source WGS84 coordinates exactly:
    even a no-op Albers round-trip followed by per-feature coordinate rounding
    can move adjacent polygons independently and introduce small overlaps/gaps.
    Positive tolerances use metric simplification and coordinate rounding.
    """
    if tol_m <= 0:
        display_geom = geom_wgs84
        if not display_geom.is_valid:
            display_geom = display_geom.buffer(0)
        return json.loads(
            gpd.GeoSeries([display_geom], crs="EPSG:4326").to_json()
        )["features"][0]["geometry"]

    geom_m = gpd.GeoSeries([geom_wgs84], crs="EPSG:4326").to_crs(MH_ALBERS_PROJ).iloc[0]
    simp_m = geom_m.simplify(tol_m, preserve_topology=True)
    if simp_m.is_empty:
        simp_m = geom_m
    if not simp_m.is_valid:
        simp_m = simp_m.buffer(0)
    simp_wgs = gpd.GeoSeries([simp_m], crs=MH_ALBERS_PROJ).to_crs(epsg=4326).iloc[0]
    if not simp_wgs.is_valid:
        simp_wgs = simp_wgs.buffer(0)
    gj = json.loads(gpd.GeoSeries([simp_wgs]).to_json())["features"][0]["geometry"]
    gj["coordinates"] = _round_coords(gj["coordinates"], dp)
    return gj


def build_geometries() -> dict[str, Any]:
    """Clean India_AC (post-2008), Maharashtra_pre2008ac (1978-2004), and 2011_Dist shapefiles."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Post-2008 Maharashtra 288 AC polygons (DataMeet India_AC, CC BY 2.5 India)
    ac_gdf = gpd.read_file(RAW_DIR / "India_AC.shp")
    mh = ac_gdf[
        ac_gdf["ST_NAME"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)
        & (ac_gdf["AC_NO"].fillna(0).astype(int) > 0)
    ].copy()
    mh["AC_NO"] = mh["AC_NO"].astype(int)
    mh = mh.to_crs(epsg=4326)
    mh["geometry"] = mh["geometry"].buffer(0)

    if mh["AC_NO"].duplicated().any():
        mh = mh.dissolve(by="AC_NO", as_index=False, aggfunc="first")

    mh = mh.sort_values("AC_NO").reset_index(drop=True)
    assert len(mh) == 288, f"Expected 288 post-2008 ACs, got {len(mh)}"

    centroids_wgs = _centroids_wgs84(mh)

    # Cross-check post-2008 reservation status against official TCPD 2019 Constituency_Type
    # (DataMeet India_AC omits the "(SC)" suffix on AC 57 Nagpur North).
    tcpd_res_2009: dict[int, str] = {}
    tcpd_path = RAW_DIR / "TCPD_Maharashtra_AE.csv.gz"
    if tcpd_path.exists():
        import pandas as pd
        tdf = pd.read_csv(tcpd_path, usecols=["Year", "Poll_No", "Constituency_No", "Constituency_Type"], low_memory=False)
        t19 = tdf[(tdf["Year"] == 2019) & (tdf["Poll_No"] == 0)].drop_duplicates("Constituency_No")
        for _, tr in t19.iterrows():
            ct = str(tr["Constituency_Type"]).strip().upper()
            if ct in ("GEN", "SC", "ST"):
                tcpd_res_2009[int(tr["Constituency_No"])] = ct

    records = []
    features = []
    for i, row in mh.iterrows():
        ac_no = int(row["AC_NO"])
        ac_key = f"2009+_{ac_no:03d}"
        clean_name, res_status = _clean_ac_name(row["AC_NAME"])
        if ac_no in tcpd_res_2009:
            res_status = tcpd_res_2009[ac_no]
        dkey = normalize_district_key(row["DIST_NAME"])
        dinfo = REGION_LOOKUP.get(dkey, {"district": dkey, "region": "Unknown", "tier_hint": "Rural", "old_name": None, "marathi": None})
        c_lat = round(float(centroids_wgs.iloc[i].y), 5)
        c_lon = round(float(centroids_wgs.iloc[i].x), 5)

        gj = _simplify_metric_to_geojson(row["geometry"], DISPLAY_AC_TOL_M, DISPLAY_COORD_DP)

        props = {
            "ac_key": ac_key,
            "ac_no": ac_no,
            "ac_name": clean_name,
            "district_key": dkey,
            "district": dinfo["district"],
            "old_district": dinfo["old_name"],
            "marathi_district": dinfo["marathi"],
            "region": dinfo["region"],
            "tier": dinfo["tier_hint"],
            "reservation": res_status,
            "lat": c_lat,
            "lon": c_lon,
        }
        records.append(props)
        features.append({"type": "Feature", "id": ac_key, "properties": props, "geometry": gj})

    (PROCESSED_DIR / "geo_ac_2009.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")),
        encoding="utf-8",
    )
    mh.to_file(PROCESSED_DIR / "mh_ac_2009_clean.geojson", driver="GeoJSON")

    # 2. Pre-2008 Maharashtra 288 AC polygons (TCPD pre2008Maps — covers 1978-2004!)
    pre_meta_by_no: dict[int, dict[str, Any]] = {}
    pre_path = RAW_DIR / "Maharashtra_pre2008ac.geojson"
    if pre_path.exists():
        pre = gpd.read_file(pre_path).to_crs(epsg=4326)
        pre["AC_NO"] = pre["AC_NO"].astype(int)
        pre["geometry"] = pre["geometry"].buffer(0)
        if pre["AC_NO"].duplicated().any():
            pre = pre.dissolve(by="AC_NO", as_index=False, aggfunc="first")
        pre = pre.sort_values("AC_NO").reset_index(drop=True)
        assert len(pre) == 288, f"Expected 288 pre-2008 ACs, got {len(pre)}"

        # Spatial-join centroids to Census 2011 districts to assign Region & District accurately!
        dist_gdf_tmp = gpd.read_file(RAW_DIR / "2011_Dist.shp").to_crs(epsg=4326)
        mhd_tmp = dist_gdf_tmp[dist_gdf_tmp["ST_NM"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)].copy()
        mhd_tmp["dkey"] = mhd_tmp["DISTRICT"].apply(normalize_district_key)

        pre_centroids = gpd.GeoDataFrame(
            {"AC_NO": pre["AC_NO"]},
            geometry=_centroids_wgs84(pre),
            crs="EPSG:4326",
        )
        joined = gpd.sjoin(pre_centroids, mhd_tmp[["dkey", "geometry"]], how="left", predicate="within")
        joined = joined[~joined.index.duplicated(keep="first")]

        pre_features = []
        for i, row in pre.iterrows():
            ac_no = int(row["AC_NO"])
            ac_key = f"1978-2004_{ac_no:03d}"
            dkey = joined.loc[i, "dkey"] if i in joined.index and isinstance(joined.loc[i, "dkey"], str) else None
            dinfo = REGION_LOOKUP.get(dkey, {"district": None, "region": None, "tier_hint": None})
            c_lat = round(float(pre_centroids.iloc[i].geometry.y), 5)
            c_lon = round(float(pre_centroids.iloc[i].geometry.x), 5)
            gj = _simplify_metric_to_geojson(row["geometry"], DISPLAY_AC_TOL_M, DISPLAY_COORD_DP)
            props = {
                "ac_key": ac_key,
                "ac_no": ac_no,
                "ac_name": str(row["AC_NAME"]).strip(),
                "district": dinfo["district"],
                "region": dinfo["region"],
                "reservation": str(row["AC_TYPE"]).strip() if row.get("AC_TYPE") else "GEN",
                "lat": c_lat,
                "lon": c_lon,
            }
            pre_meta_by_no[ac_no] = props
            pre_features.append({"type": "Feature", "id": ac_key, "properties": props, "geometry": gj})

        (PROCESSED_DIR / "geo_ac_pre2008.geojson").write_text(
            json.dumps({"type": "FeatureCollection", "features": pre_features}, separators=(",", ":")),
            encoding="utf-8",
        )
        pre.to_file(PROCESSED_DIR / "mh_ac_pre2008_clean.geojson", driver="GeoJSON")

    # 3. District & Region dissolved polygons
    dist_gdf = gpd.read_file(RAW_DIR / "2011_Dist.shp")
    mhd = dist_gdf[dist_gdf["ST_NM"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)].copy()
    mhd = mhd.to_crs(epsg=4326)
    mhd["geometry"] = mhd["geometry"].buffer(0)

    dist_features = []
    region_geoms: dict[str, list[Any]] = {}
    for _, row in mhd.iterrows():
        dkey = normalize_district_key(row["DISTRICT"])
        dinfo = REGION_LOOKUP.get(dkey, {"district": str(row["DISTRICT"]), "region": "Unknown", "old_name": None, "marathi": None})
        # Accumulate UNSIMPLIFIED authoritative district geometries for region dissolve
        region_geoms.setdefault(dinfo["region"], []).append(row["geometry"])
        gj = _simplify_metric_to_geojson(row["geometry"], DISPLAY_AGG_TOL_M, DISPLAY_COORD_DP)
        c = row["geometry"].representative_point()
        dist_features.append({
            "type": "Feature",
            "id": dkey,
            "properties": {
                "district_key": dkey,
                "district": dinfo["district"],
                "old_name": dinfo["old_name"],
                "marathi": dinfo["marathi"],
                "region": dinfo["region"],
                "lat": round(float(c.y), 4),
                "lon": round(float(c.x), 4),
            },
            "geometry": gj,
        })

    (PROCESSED_DIR / "geo_districts.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": dist_features}, separators=(",", ":")),
        encoding="utf-8",
    )

    reg_features = []
    for region_name, geoms in sorted(region_geoms.items()):
        # Dissolve in Albers Equal-Area metres from authoritative district polygons, then simplify cleanly
        geoms_m = gpd.GeoSeries(geoms, crs="EPSG:4326").to_crs(MH_ALBERS_PROJ).tolist()
        merged_m = unary_union(geoms_m).buffer(0)
        merged_wgs = gpd.GeoSeries([merged_m], crs=MH_ALBERS_PROJ).to_crs(epsg=4326).iloc[0]
        c = merged_wgs.representative_point()
        gj = _simplify_metric_to_geojson(merged_wgs, DISPLAY_AGG_TOL_M, DISPLAY_COORD_DP)
        reg_features.append({
            "type": "Feature",
            "id": region_name,
            "properties": {"region": region_name, "lat": round(float(c.y), 4), "lon": round(float(c.x), 4)},
            "geometry": gj,
        })
    (PROCESSED_DIR / "geo_regions.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": reg_features}, separators=(",", ":")),
        encoding="utf-8",
    )

    return {
        "ac_meta_by_no": {r["ac_no"]: r for r in records},
        "pre_meta_by_no": pre_meta_by_no,
        "ac_count": len(records),
        "pre_ac_count": len(pre_meta_by_no),
        "district_count": len(dist_features),
        "region_count": len(reg_features),
    }
