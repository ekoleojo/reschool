"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { computeCompositeScore } from "@/lib/scoring";
import type { SchoolSummary } from "@/lib/types";
import "maplibre-gl/dist/maplibre-gl.css";

interface RankedMapItem {
  school: SchoolSummary;
  calc: ReturnType<typeof computeCompositeScore>;
  rank: number | null;
}

const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

export function SchoolMapLibre({ rankedSchools }: { rankedSchools: RankedMapItem[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapMode, setMapMode] = useState<"street" | "fallback">("street");
  const [statusNote, setStatusNote] = useState<string>("OpenFreeMap UK Vector Tiles (£0)");

  const geoSchools = rankedSchools
    .filter((item) => item.school.lat !== null && item.school.lng !== null)
    .slice(0, 120);

  useEffect(() => {
    if (mapMode !== "street" || !containerRef.current) return;

    let cancelled = false;
    let mapInstance: import("maplibre-gl").Map | null = null;
    const markers: import("maplibre-gl").Marker[] = [];

    (async () => {
      try {
        const maplibregl = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: OPENFREEMAP_STYLE,
          center: [-1.45, 52.35], // England centre
          zoom: 5.7,
          attributionControl: { compact: true },
        });
        mapInstance = map;

        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

        map.on("error", () => {
          // If tiles are unreachable/blocked (e.g. offline sandbox), switch cleanly to SVG Geo Plot
          if (!cancelled) {
            setStatusNote("Offline / Vector tiles unavailable — switched to SVG Geo Plot");
            setMapMode("fallback");
          }
        });

        const bounds = new maplibregl.LngLatBounds();

        geoSchools.forEach(({ school, calc, rank }) => {
          const lng = school.lng!;
          const lat = school.lat!;
          bounds.extend([lng, lat]);

          const bg = !calc.isRanked
            ? "#a65f0e"
            : (calc.score ?? 0) >= 75
              ? "#157355"
              : (calc.score ?? 0) >= 50
                ? "#153b5e"
                : "#b0322b";

          const el = document.createElement("button");
          el.type = "button";
          el.setAttribute("aria-label", `${school.name} (URN ${school.urn})`);
          el.textContent = rank ? `${rank}` : "P";
          el.style.cssText = `
            width: 26px; height: 26px; border-radius: 999px;
            background: ${bg}; color: #ffffff; border: 2px solid #ffffff;
            font-size: 11px; font-weight: 700; cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 2px 6px rgba(20, 27, 36, 0.35);
          `;

          const safeName = school.name.replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const scoreLine = calc.isRanked && calc.score !== null
            ? `Composite Score: <strong>${calc.score.toFixed(1)}/100</strong>`
            : `<strong>Partial Profile</strong> (${calc.coveragePct}% coverage)`;
          const a8Line = school.ks4?.attainment8 != null
            ? `Attainment 8: <strong>${school.ks4.attainment8.toFixed(1)}</strong>`
            : "";

          const popup = new maplibregl.Popup({ offset: 18, maxWidth: "250px" }).setHTML(`
            <div style="font-family: system-ui, sans-serif; font-size: 12.5px; line-height: 1.45; color: #141b24;">
              <div style="font-weight: 700; font-size: 13.5px; margin-bottom: 3px;">${safeName}</div>
              <div style="color: #546070; margin-bottom: 5px;">URN ${school.urn} · ${school.laName} (${school.postcode})</div>
              <div>${scoreLine}</div>
              ${a8Line ? `<div>${a8Line}</div>` : ""}
              <a href="/school/${school.slug}" style="display:inline-block; margin-top:7px; color:#153b5e; font-weight:700; text-decoration:underline;">Open School Profile →</a>
            </div>
          `);

          const marker = new maplibregl.Marker({ element: el })
            .setLngLat([lng, lat])
            .setPopup(popup)
            .addTo(map);
          markers.push(marker);
        });

        if (geoSchools.length === 1) {
          map.setCenter([geoSchools[0].school.lng!, geoSchools[0].school.lat!]);
          map.setZoom(12);
        } else if (geoSchools.length > 1) {
          map.fitBounds(bounds, { padding: 48, maxZoom: 12, duration: 0 });
        }
      } catch {
        if (!cancelled) {
          setStatusNote("WebGL unavailable — switched to SVG Geo Plot");
          setMapMode("fallback");
        }
      }
    })();

    return () => {
      cancelled = true;
      markers.forEach((m) => m.remove());
      mapInstance?.remove();
    };
  }, [geoSchools, mapMode]);

  return (
    <section className="map-split">
      <div className="panel">
        <div className="section-heading">
          <span>Interactive UK School Map ({geoSchools.length} plotted)</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11.5, color: "var(--ink-muted)", fontWeight: 500 }}>
              {statusNote}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setMapMode((m) => {
                  const next = m === "street" ? "fallback" : "street";
                  setStatusNote(
                    next === "street"
                      ? "OpenFreeMap UK Vector Tiles (£0)"
                      : "Schematic SVG Geo Plot"
                  );
                  return next;
                })
              }
            >
              {mapMode === "street" ? "SVG Plot" : "Street Map"}
            </button>
          </div>
        </div>

        {mapMode === "street" ? (
          <div
            ref={containerRef}
            style={{
              width: "100%",
              height: 440,
              borderRadius: "var(--radius-md)",
              overflow: "hidden",
              border: "1px solid var(--border-hairline)",
            }}
          />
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
        {geoSchools.map(({ school, calc, rank }) => {
          const { x, y } = project(school.lat!, school.lng!);
          const color = !calc.isRanked
            ? "#a65f0e"
            : (calc.score ?? 0) >= 75
              ? "#157355"
              : (calc.score ?? 0) >= 50
                ? "#153b5e"
                : "#b0322b";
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
