"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "./BrandLogo";
import { useAppContext } from "./CompareContext";

export function AppHeader() {
  const pathname = usePathname();
  const {
    user,
    signOut,
    persona,
    setPersona,
    compareList,
    compareTrayOpen,
    dismissCompareTray,
    removeCompare,
    clearCompare,
    shortlist,
  } = useAppContext();

  const compareHref =
    compareList.length > 0
      ? `/compare?urns=${compareList.map((c) => c.urn).join(",")}`
      : "/compare";

  const initials = user
    ? user.name
        .split(/\s+/)
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <>
      <header className="site-header">
        <div className="container header-inner header-inner-slim">
          <Link href="/" className="brand-link" aria-label="ReSchool home">
            <BrandLogo />
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <Link href="/" className={`nav-link ${pathname === "/" ? "active" : ""}`}>
              Explore
            </Link>
            <Link
              href="/top-10"
              className={`nav-link ${pathname.startsWith("/top-10") ? "active" : ""}`}
            >
              Top 10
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
              href="/trusts"
              className={`nav-link ${pathname.startsWith("/trust") ? "active" : ""}`}
            >
              Trusts
            </Link>
            <Link
              href="/shortlist"
              className={`nav-link ${pathname.startsWith("/shortlist") ? "active" : ""}`}
            >
              <span>Mylist</span>
              {shortlist.length > 0 && (
                <span className="nav-badge nav-badge-soft">{shortlist.length}</span>
              )}
            </Link>
          </nav>

          <div className="header-actions">
            <div className="segmented segmented-compact" role="group" aria-label="Audience mode">
              <button
                id="global-persona-parent"
                type="button"
                onClick={() => setPersona("parent")}
                className={`seg-btn ${persona === "parent" ? "active" : ""}`}
              >
                Parent
              </button>
              <button
                id="global-persona-student"
                type="button"
                onClick={() => setPersona("student")}
                className={`seg-btn ${persona === "student" ? "active" : ""}`}
              >
                Student
              </button>
              <button
                id="global-persona-teacher"
                type="button"
                onClick={() => setPersona("teacher")}
                className={`seg-btn ${persona === "teacher" ? "active" : ""}`}
              >
                Teacher
              </button>
            </div>

            {user ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Link
                  href="/signin"
                  className="btn btn-soft btn-sm"
                  title={user.email}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      background: "var(--brand-navy)",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {initials}
                  </span>
                  <span>{user.name.split(" ")[0]}</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void signOut()}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                id="header-signin-link"
                href={`/signin?returnTo=${encodeURIComponent(pathname || "/")}`}
                className="btn btn-sm"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Sticky Compare Tray (appears only when user actively adds/edits comparisons) */}
      {compareTrayOpen && compareList.length > 0 && !pathname.startsWith("/compare") && (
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
            <button
              type="button"
              onClick={dismissCompareTray}
              aria-label="Hide compare tray"
              title="Hide bar"
              style={{
                background: "rgba(255,255,255,0.14)",
                border: "none",
                color: "#ffffff",
                borderRadius: 999,
                width: 26,
                height: 26,
                fontSize: 15,
                lineHeight: 1,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ×
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
