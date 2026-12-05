"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { computeCompositeScore } from "@/lib/scoring";
import type { SchoolSummary } from "@/lib/types";

interface RankedMapItem {
  school: SchoolSummary;
  calc: ReturnType<typeof computeCompositeScore>;
  rank: number | null;
}

const TILE_SIZE = 256;

const ENGLAND_CITIES = [
  { name: "London", lat: 51.5074, lng: -0.1278 },
  { name: "Birmingham", lat: 52.4862, lng: -1.8904 },
  { name: "Manchester", lat: 53.4808, lng: -2.2426 },
  { name: "Leeds", lat: 53.8008, lng: -1.5491 },
  { name: "Bristol", lat: 51.4545, lng: -2.5879 },
  { name: "Newcastle", lat: 54.9783, lng: -1.6178 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function latLngToWorld(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = clamp(lat, -85.0511, 85.0511);
  const sin = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clamp(lat, 49.0, 56.5), lng: clamp(lng, -7.0, 3.0) };
}

function computeInitialViewport(geoSchools: RankedMapItem[]): {
  lat: number;
  lng: number;
  zoom: number;
} {
  if (geoSchools.length === 0) {
    return { lat: 52.55, lng: -1.45, zoom: 6 };
  }
  if (geoSchools.length === 1) {
    return {
      lat: geoSchools[0].school.lat!,
      lng: geoSchools[0].school.lng!,
      zoom: 12,
    };
  }
  const lats = geoSchools.map((g) => g.school.lat!);
  const lngs = geoSchools.map((g) => g.school.lng!);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const lat = (minLat + maxLat) / 2;
  const lng = (minLng + maxLng) / 2;

  // Pick largest integer zoom (6..12) where all pins fit inside ~620x380 px
  for (let z = 12; z >= 6; z--) {
    const nw = latLngToWorld(maxLat, minLng, z);
    const se = latLngToWorld(minLat, maxLng, z);
    if (Math.abs(se.x - nw.x) <= 580 && Math.abs(se.y - nw.y) <= 350) {
      return { lat, lng, zoom: z };
    }
  }
  return { lat, lng, zoom: 6 };
}

function markerColor(calc: ReturnType<typeof computeCompositeScore>): string {
  if (!calc.isRanked) return "#a65f0e";
  if ((calc.score ?? 0) >= 75) return "#157355";
  if ((calc.score ?? 0) >= 50) return "#153b5e";
  return "#b0322b";
}

export function SchoolMapLibre({ rankedSchools }: { rankedSchools: RankedMapItem[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const geoSchools = useMemo(
    () =>
      rankedSchools
        .filter((item) => item.school.lat !== null && item.school.lng !== null)
        .slice(0, 120),
    [rankedSchools]
  );

  const defaultView = useMemo(() => computeInitialViewport(geoSchools), [geoSchools]);

  const [mapMode, setMapMode] = useState<"street" | "fallback">("street");
  const [viewportOverride, setViewportOverride] = useState<{
    lat: number;
    lng: number;
    zoom: number;
  } | null>(null);
  const [selectedUrn, setSelectedUrn] = useState<string | null>(null);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [mapWidth, setMapWidth] = useState(680);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 120) setMapWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mapMode]);

  const viewport = viewportOverride ?? defaultView;
  const mapHeight = 440;

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originWorldX: number;
    originWorldY: number;
    zoom: number;
  } | null>(null);

  const centerWorld = latLngToWorld(viewport.lat, viewport.lng, viewport.zoom);
  const topLeftX = centerWorld.x - mapWidth / 2;
  const topLeftY = centerWorld.y - mapHeight / 2;

  // Compute visible 256px Web Mercator raster tiles
  const tiles = useMemo(() => {
    const z = viewport.zoom;
    const maxTile = Math.pow(2, z) - 1;
    const minTx = Math.max(0, Math.floor(topLeftX / TILE_SIZE));
    const maxTx = Math.min(maxTile, Math.floor((topLeftX + mapWidth) / TILE_SIZE));
    const minTy = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
    const maxTy = Math.min(maxTile, Math.floor((topLeftY + mapHeight) / TILE_SIZE));

    const list: Array<{ tx: number; ty: number; left: number; top: number; url: string }> = [];
    for (let tx = minTx; tx <= maxTx; tx++) {
      for (let ty = minTy; ty <= maxTy; ty++) {
        list.push({
          tx,
          ty,
          left: Math.round(tx * TILE_SIZE - topLeftX),
          top: Math.round(ty * TILE_SIZE - topLeftY),
          url: `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`,
        });
      }
    }
    return list;
  }, [viewport.zoom, topLeftX, topLeftY, mapWidth]);

  const selectedItem = useMemo(
    () => geoSchools.find((g) => g.school.urn === selectedUrn) ?? null,
    [geoSchools, selectedUrn]
  );

  const adjustZoom = (delta: number) => {
    setViewportOverride({
      lat: viewport.lat,
      lng: viewport.lng,
      zoom: clamp(viewport.zoom + delta, 5, 14),
    });
  };

  return (
    <section className="map-split">
      <div className="panel">
        <div className="section-heading">
          <span>Interactive UK School Map ({geoSchools.length} plotted)</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11.5, color: "var(--ink-muted)", fontWeight: 500 }}>
              {mapMode === "street"
                ? tilesFailed
                  ? "UK Coordinate Grid (Street tiles offline)"
                  : "OpenStreetMap UK Street Tiles (£0)"
                : "Schematic SVG Geo Plot"}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMapMode((m) => (m === "street" ? "fallback" : "street"))}
            >
              {mapMode === "street" ? "SVG Plot" : "Street Map"}
            </button>
          </div>
        </div>

        {mapMode === "street" ? (
          <div
            ref={containerRef}
            role="region"
            aria-label="Interactive UK street map of secondary schools"
            style={{
              position: "relative",
              width: "100%",
              height: mapHeight,
              borderRadius: "var(--radius-md)",
              overflow: "hidden",
              border: "1px solid var(--border-hairline)",
              background:
                "linear-gradient(180deg, #eef4f8 0%, #f5f7f2 100%)",
              cursor: "grab",
              userSelect: "none",
              touchAction: "none",
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button, a")) return;
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              dragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                originWorldX: centerWorld.x,
                originWorldY: centerWorld.y,
                zoom: viewport.zoom,
              };
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d?.active) return;
              const nextWorldX = d.originWorldX - (e.clientX - d.startX);
              const nextWorldY = d.originWorldY - (e.clientY - d.startY);
              const nextLL = worldToLatLng(nextWorldX, nextWorldY, d.zoom);
              setViewportOverride({ lat: nextLL.lat, lng: nextLL.lng, zoom: d.zoom });
            }}
            onPointerUp={() => {
              if (dragRef.current) dragRef.current.active = false;
            }}
            onPointerCancel={() => {
              if (dragRef.current) dragRef.current.active = false;
            }}
          >
            {/* Subtle coordinate grid fallback underneath tiles */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                backgroundImage:
                  "linear-gradient(to right, rgba(21, 59, 94, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(21, 59, 94, 0.06) 1px, transparent 1px)",
                backgroundSize: "48px 48px",
                pointerEvents: "none",
              }}
            />

            {/* Web Mercator street tiles */}
            {!tilesFailed &&
              tiles.map((t) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${viewport.zoom}-${t.tx}-${t.ty}`}
                  src={t.url}
                  alt=""
                  draggable={false}
                  width={TILE_SIZE}
                  height={TILE_SIZE}
                  onError={() => setTilesFailed(true)}
                  style={{
                    position: "absolute",
                    left: t.left,
                    top: t.top,
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    pointerEvents: "none",
                  }}
                />
              ))}

            {/* City reference labels when street tiles are offline */}
            {tilesFailed &&
              ENGLAND_CITIES.map((city) => {
                const pt = latLngToWorld(city.lat, city.lng, viewport.zoom);
                const left = pt.x - topLeftX;
                const top = pt.y - topLeftY;
                if (left < -40 || left > mapWidth + 40 || top < -20 || top > mapHeight + 20) {
                  return null;
                }
                return (
                  <div
                    key={city.name}
                    style={{
                      position: "absolute",
                      left,
                      top,
                      transform: "translate(-50%, -50%)",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#475569",
                      background: "rgba(255,255,255,0.82)",
                      padding: "1px 6px",
                      borderRadius: 999,
                      pointerEvents: "none",
                    }}
                  >
                    {city.name}
                  </div>
                );
              })}

            {/* Interactive school pins */}
            {geoSchools.map(({ school, calc, rank }) => {
              const pt = latLngToWorld(school.lat!, school.lng!, viewport.zoom);
              const left = pt.x - topLeftX;
              const top = pt.y - topLeftY;
              if (left < -20 || left > mapWidth + 20 || top < -20 || top > mapHeight + 20) {
                return null;
              }
              const bg = markerColor(calc);
              const isSelected = selectedUrn === school.urn;
              return (
                <button
                  key={school.urn}
                  type="button"
                  aria-label={`${school.name} (URN ${school.urn})`}
                  title={`${school.name} (URN ${school.urn})`}
                  onClick={() => setSelectedUrn(isSelected ? null : school.urn)}
                  style={{
                    position: "absolute",
                    left,
                    top,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.2 : 1})`,
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: bg,
                    color: "#ffffff",
                    border: isSelected ? "2.5px solid #0f172a" : "2px solid #ffffff",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 2px 6px rgba(20, 27, 36, 0.35)",
                    zIndex: isSelected ? 20 : 10,
                    padding: 0,
                  }}
                >
                  {rank ?? "P"}
                </button>
              );
            })}

            {/* Zoom & Reset controls */}
            <div
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                display: "flex",
                flexDirection: "column",
                gap: 4,
                zIndex: 30,
              }}
            >
              <button
                type="button"
                aria-label="Zoom in"
                className="btn btn-sm"
                style={{ width: 32, padding: "4px 0", background: "#ffffff" }}
                onClick={() => adjustZoom(1)}
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                className="btn btn-sm"
                style={{ width: 32, padding: "4px 0", background: "#ffffff" }}
                onClick={() => adjustZoom(-1)}
              >
                −
              </button>
              <button
                type="button"
                aria-label="Reset map view"
                className="btn btn-sm"
                style={{ width: 32, padding: "4px 0", background: "#ffffff", fontSize: 11 }}
                onClick={() => {
                  setViewportOverride(null);
                  setSelectedUrn(null);
                }}
              >
                ↺
              </button>
            </div>

            {/* Selected school popup card */}
            {selectedItem && (
              <div
                style={{
                  position: "absolute",
                  left: 14,
                  bottom: 30,
                  maxWidth: 290,
                  background: "#ffffff",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius-md)",
                  padding: "12px 14px",
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.16)",
                  zIndex: 35,
                  fontSize: 12.5,
                  lineHeight: 1.45,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <strong style={{ fontSize: 13.5, color: "var(--ink-primary)" }}>
                    {selectedItem.rank ? `#${selectedItem.rank} ` : ""}
                    {selectedItem.school.name}
                  </strong>
                  <button
                    type="button"
                    aria-label="Close school popup"
                    onClick={() => setSelectedUrn(null)}
                    style={{
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      fontSize: 16,
                      lineHeight: 1,
                      color: "var(--ink-muted)",
                      padding: 0,
                    }}
                  >
                    ×
                  </button>
                </div>
                <div style={{ color: "var(--ink-muted)", margin: "2px 0 6px" }}>
                  URN {selectedItem.school.urn} · {selectedItem.school.laName} (
                  {selectedItem.school.postcode})
                </div>
                <div>
                  {selectedItem.calc.isRanked && selectedItem.calc.score !== null ? (
                    <>
                      Composite Score:{" "}
                      <strong>{selectedItem.calc.score.toFixed(1)}/100</strong>
                    </>
                  ) : (
                    <>
                      <strong>Partial Profile</strong> ({selectedItem.calc.coveragePct}%
                      coverage)
                    </>
                  )}
                  {selectedItem.school.ks4?.attainment8 != null && (
                    <>
                      {" "}
                      · Attainment 8:{" "}
                      <strong>{selectedItem.school.ks4.attainment8.toFixed(1)}</strong>
                    </>
                  )}
                </div>
                <Link
                  href={`/school/${selectedItem.school.slug}`}
                  prefetch={false}
                  style={{
                    display: "inline-block",
                    marginTop: 7,
                    color: "var(--brand-primary)",
                    fontWeight: 700,
                    textDecoration: "underline",
                  }}
                >
                  Open School Profile →
                </Link>
              </div>
            )}

            {/* Map attribution */}
            <div
              style={{
                position: "absolute",
                right: 8,
                bottom: 6,
                background: "rgba(255,255,255,0.86)",
                padding: "2px 7px",
                borderRadius: 4,
                fontSize: 10.5,
                color: "#475569",
                zIndex: 25,
              }}
            >
              © OpenStreetMap contributors
            </div>
          </div>
        ) : (
          <FallbackSvgPlot geoSchools={geoSchools} />
        )}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 14,
            marginTop: 10,
            fontSize: 12,
            color: "var(--ink-muted)",
          }}
        >
          <span>
            <span className="slider-dot" style={{ background: "#157355" }} />
            Score 75+
          </span>
          <span>
            <span className="slider-dot" style={{ background: "#153b5e" }} />
            Score 50–74
          </span>
          <span>
            <span className="slider-dot" style={{ background: "#b0322b" }} />
            Score &lt;50
          </span>
          <span>
            <span className="slider-dot" style={{ background: "#a65f0e" }} />
            Partial / Independent (P)
          </span>
        </div>
      </div>

      <div className="stack-md" style={{ maxHeight: 520, overflowY: "auto" }}>
        {rankedSchools.slice(0, 60).map(({ school, calc, rank }) => (
          <Link
            key={school.urn}
            href={`/school/${school.slug}`}
            prefetch={false}
            className="peer-row"
            style={{ background: "var(--bg-surface)" }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                {rank ? `#${rank} ` : "Partial · "}
                {school.name}
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                URN {school.urn} · {school.laName} ({school.postcode})
              </div>
            </div>
            <div className="mono" style={{ fontWeight: 700, fontSize: 15 }}>
              {calc.isRanked && calc.score !== null ? calc.score.toFixed(1) : "—"}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function FallbackSvgPlot({ geoSchools }: { geoSchools: RankedMapItem[] }) {
  const lats = geoSchools.map((g) => g.school.lat!);
  const lngs = geoSchools.map((g) => g.school.lng!);
  const minLat = lats.length > 1 ? Math.min(...lats) - 0.12 : 50.4;
  const maxLat = lats.length > 1 ? Math.max(...lats) + 0.12 : 55.3;
  const minLng = lngs.length > 1 ? Math.min(...lngs) - 0.25 : -3.8;
  const maxLng = lngs.length > 1 ? Math.max(...lngs) + 0.25 : 0.8;

  const project = (lat: number, lng: number) => {
    const x = 44 + ((lng - minLng) / Math.max(maxLng - minLng, 0.05)) * 512;
    const y = 390 - ((lat - minLat) / Math.max(maxLat - minLat, 0.05)) * 340;
    return { x, y };
  };

  return (
    <div className="map-svg-box">
      <svg viewBox="0 0 600 430" style={{ width: "100%", height: "auto", display: "block" }}>
        <line x1="40" y1="215" x2="560" y2="215" stroke="#d5dee6" strokeDasharray="4 4" />
        <line x1="300" y1="30" x2="300" y2="400" stroke="#d5dee6" strokeDasharray="4 4" />
        {ENGLAND_CITIES.map((city) => {
          if (city.lat < minLat || city.lat > maxLat || city.lng < minLng || city.lng > maxLng) {
            return null;
          }
          const { x, y } = project(city.lat, city.lng);
          return (
            <g key={city.name} opacity={0.65}>
              <circle cx={x} cy={y} r={2.5} fill="#64748b" />
              <text x={x + 6} y={y + 3} fill="#475569" fontSize="10" fontWeight="600">
                {city.name}
              </text>
            </g>
          );
        })}
        {geoSchools.map(({ school, calc, rank }) => {
          const { x, y } = project(school.lat!, school.lng!);
          const color = markerColor(calc);
          return (
            <a key={school.urn} href={`/school/${school.slug}`}>
              <g style={{ cursor: "pointer" }}>
                <circle cx={x} cy={y} r={14} fill={color} opacity={0.18} />
                <circle cx={x} cy={y} r={9} fill={color} stroke="#ffffff" strokeWidth={1.5} />
                <text
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                >
                  {rank ? rank : "P"}
                </text>
                <title>
                  {school.name} (URN {school.urn}) —{" "}
                  {calc.isRanked ? `Score ${calc.score}` : "Partial Profile"}
                </title>
              </g>
            </a>
          );
        })}
      </svg>
    </div>
  );
}
