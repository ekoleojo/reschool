"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandLogo } from "./BrandLogo";
import { useAppContext } from "./CompareContext";

export function AppHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const personaLabel =
    persona === "teacher" ? "Teacher" : persona === "student" ? "Student" : "Parent";

  const cyclePersona = () => {
    const next =
      persona === "parent" ? "student" : persona === "student" ? "teacher" : "parent";
    setPersona(next);
  };

  return (
    <>
      <header className="site-header">
        <div className="container header-inner header-inner-slim">
          <Link
            href="/"
            className="brand-link"
            aria-label="ReSchool home"
            onClick={() => setMobileMenuOpen(false)}
          >
            <BrandLogo />
          </Link>

          {/* Desktop Navigation */}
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

          {/* Desktop Audience Switcher & Auth */}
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

          {/* Mobile Compact Actions (<= 760px: single 56px row, zero wrapping) */}
          <div className="mobile-header-actions">
            <button
              id="mobile-persona-cycle"
              type="button"
              className="mobile-persona-pill"
              onClick={cyclePersona}
              aria-label={`Switch audience mode (currently ${personaLabel})`}
            >
              {personaLabel}
            </button>
            <button
              id="mobile-menu-toggle"
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Menu Drawer */}
        {mobileMenuOpen && (
          <div className="mobile-menu-drawer" role="region" aria-label="Mobile menu">
            <div className="container mobile-menu-inner">
              <div className="mobile-menu-row">
                <span className="mobile-menu-label">View for:</span>
                <div className="segmented segmented-compact" role="group" aria-label="Mobile audience mode">
                  <button
                    type="button"
                    onClick={() => setPersona("parent")}
                    className={`seg-btn ${persona === "parent" ? "active" : ""}`}
                  >
                    Parent
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersona("student")}
                    className={`seg-btn ${persona === "student" ? "active" : ""}`}
                  >
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersona("teacher")}
                    className={`seg-btn ${persona === "teacher" ? "active" : ""}`}
                  >
                    Teacher
                  </button>
                </div>
              </div>

              <div className="mobile-menu-links">
                <Link
                  href="/trusts"
                  className="mobile-menu-tile"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  School Trusts (MATs)
                </Link>
                <Link
                  href="/updates"
                  className="mobile-menu-tile"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Official Updates
                </Link>
                <Link
                  href="/methodology"
                  className="mobile-menu-tile"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  How Scores Work
                </Link>
                <Link
                  href="/about"
                  className="mobile-menu-tile"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  About ReSchool
                </Link>
              </div>

              <div className="mobile-menu-auth">
                {user ? (
                  <>
                    <Link
                      href="/signin"
                      className="btn btn-soft btn-sm"
                      style={{ flex: 1, justifyContent: "center" }}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {user.name}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void signOut();
                      }}
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <Link
                    href={`/signin?returnTo=${encodeURIComponent(pathname || "/")}`}
                    className="btn btn-primary btn-sm"
                    style={{ width: "100%", justifyContent: "center" }}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Sign in to sync Mylist
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Fixed Mobile Bottom Tab Bar (<= 760px) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <Link
          href="/"
          className={`mobile-tab ${pathname === "/" ? "active" : ""}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span>Explore</span>
        </Link>

        <Link
          href="/top-10"
          className={`mobile-tab ${pathname.startsWith("/top-10") ? "active" : ""}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
          <span>Top 10</span>
        </Link>

        <Link
          href={compareHref}
          className={`mobile-tab ${pathname.startsWith("/compare") ? "active" : ""}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          <span className="mobile-tab-icon-wrap">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M16 3h5v5" />
              <path d="M8 21H3v-5" />
              <path d="M21 3 14 10" />
              <path d="M3 21l7-7" />
            </svg>
            {compareList.length > 0 && (
              <span className="mobile-tab-badge">{compareList.length}</span>
            )}
          </span>
          <span>Compare</span>
        </Link>

        <Link
          href="/shortlist"
          className={`mobile-tab ${pathname.startsWith("/shortlist") ? "active" : ""}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          <span className="mobile-tab-icon-wrap">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            {shortlist.length > 0 && (
              <span className="mobile-tab-badge mobile-tab-badge-green">{shortlist.length}</span>
            )}
          </span>
          <span>Mylist</span>
        </Link>
      </nav>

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
