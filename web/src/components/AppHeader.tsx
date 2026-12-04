"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppContext } from "./CompareContext";

export function AppHeader() {
  const pathname = usePathname();
  const { persona, setPersona, compareList, removeCompare, clearCompare, shortlist } =
    useAppContext();

  const compareHref =
    compareList.length > 0
      ? `/compare?urns=${compareList.map((c) => c.urn).join(",")}`
      : "/compare";

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand-link">
            <span className="brand-mark">SL</span>
            <span>
              <span className="brand-title">SchoolLens England</span>
              <span className="brand-sub">Secondary School Intelligence · URN Verified</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <Link href="/" className={`nav-link ${pathname === "/" ? "active" : ""}`}>
              Explore &amp; Rank
            </Link>
            <Link
              href="/trusts"
              className={`nav-link ${pathname.startsWith("/trust") ? "active" : ""}`}
            >
              Trusts (MATs)
            </Link>
            <Link
              href={compareHref}
              className={`nav-link ${pathname.startsWith("/compare") ? "active" : ""}`}
            >
              <span>Compare</span>
              {compareList.length > 0 && (
                <span className="nav-badge">{compareList.length}</span>
              )}
            </Link>
            <Link
              href="/shortlist"
              className={`nav-link ${pathname.startsWith("/shortlist") ? "active" : ""}`}
            >
              <span>Shortlist</span>
              {shortlist.length > 0 && (
                <span className="nav-badge">{shortlist.length}</span>
              )}
            </Link>
            <Link
              href="/methodology"
              className={`nav-link ${pathname.startsWith("/methodology") ? "active" : ""}`}
            >
              Methodology
            </Link>
          </nav>

          <div className="segmented" role="group" aria-label="Audience mode">
            <button
              id="global-persona-parent"
              type="button"
              onClick={() => setPersona("parent")}
              className={`seg-btn ${persona === "parent" ? "active" : ""}`}
            >
              Parent Mode
            </button>
            <button
              id="global-persona-teacher"
              type="button"
              onClick={() => setPersona("teacher")}
              className={`seg-btn ${persona === "teacher" ? "active" : ""}`}
            >
              Teacher Mode
            </button>
          </div>
        </div>
      </header>

      {/* Sticky Compare Tray (hidden when on /compare page or empty) */}
      {compareList.length > 0 && !pathname.startsWith("/compare") && (
        <aside className="compare-tray" aria-label="Selected schools for comparison">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12.5, opacity: 0.85, fontWeight: 600 }}>
              Compare ({compareList.length}/4):
            </span>
            {compareList.map((item) => (
              <span key={item.urn} className="tray-chip">
                <span>{item.name.split(" ").slice(0, 3).join(" ")}</span>
                <button
                  type="button"
                  className="tray-remove"
                  aria-label={`Remove ${item.name} from comparison`}
                  onClick={() => removeCompare(item.urn)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={clearCompare}
              style={{
                background: "transparent",
                border: "none",
                color: "rgba(255,255,255,0.8)",
                fontSize: 12.5,
                cursor: "pointer",
                padding: "6px 8px",
              }}
            >
              Clear
            </button>
            <Link
              href={compareHref}
              className="btn btn-sm"
              style={{ background: "#ffffff", color: "#141b24", borderColor: "#ffffff" }}
            >
              Compare Side-by-Side →
            </Link>
          </div>
        </aside>
      )}
    </>
  );
}
