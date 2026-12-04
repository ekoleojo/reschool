import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How SchoolLens England handles your privacy, Google Sign-In OAuth 2.0 scopes, cookies, and optional shortlist sync under UK GDPR.",
};

export default function PrivacyPage() {
  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Privacy Policy</h1>
          <p className="hero-lead">
            SchoolLens England is designed to be useful without creating an account. This notice
            explains what minimal personal data is processed if you choose to sign in with Google
            to sync your school shortlist across devices.
          </p>
        </div>
        <div className="pill pill-neutral mono">Last updated: December 2026</div>
      </section>

      <div className="callout callout-info">
        <strong>Summary:</strong> You can browse, search, filter, rank, compare, and print school
        briefing packs without signing in. We do not use third-party advertising networks, tracking
        pixels, or cross-site cookies, and we never sell or share personal data.
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">1. Data We Process &amp; Why</h2>
        <div className="table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Data Processed</th>
                <th>Storage &amp; Duration</th>
                <th>UK GDPR Lawful Basis</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Public School Research</strong>
                </td>
                <td>
                  No personal account data. Postcode searches are resolved server-side to compute
                  distances and are not linked to an identity.
                </td>
                <td>Not stored as personal data; local browser preferences stay in your browser.</td>
                <td>Legitimate interests (Art. 6(1)(f))</td>
              </tr>
              <tr>
                <td>
                  <strong>Local Shortlist &amp; Comparison Tray (Signed Out)</strong>
                </td>
                <td>Saved school URNs, stage tags, visit/interview dates, and personal notes.</td>
                <td>
                  Stored only in your browser&apos;s <code className="mono">localStorage</code>{" "}
                  until you clear it. Never sent to our servers while signed out.
                </td>
                <td>User-initiated local storage</td>
              </tr>
              <tr>
                <td>
                  <strong>Optional Google Sign-In (OAuth 2.0 / OIDC)</strong>
                </td>
                <td>
                  Google unique subject ID (<code className="mono">sub</code>), verified email
                  address, display name, and profile photo URL (scopes:{" "}
                  <code className="mono">openid email profile</code> only).
                </td>
                <td>
                  Stored in an encrypted/signed, <code className="mono">HttpOnly</code>,{" "}
                  <code className="mono">SameSite=Lax</code> session cookie (
                  <code className="mono">schoollens_session</code>) valid for up to 30 days, or
                  until you sign out.
                </td>
                <td>Contract / requested service (Art. 6(1)(b))</td>
              </tr>
              <tr>
                <td>
                  <strong>Cross-Device Shortlist Sync (Signed In)</strong>
                </td>
                <td>
                  Your saved school URNs, shortlist status, open-day or interview dates, and
                  free-text notes.
                </td>
                <td>
                  Stored as a private JSON object in Google Cloud Storage (
                  <code className="mono">europe-west1</code>, EU) keyed by your Google account ID
                  until you clear your shortlist or request deletion.
                </td>
                <td>Contract / requested service (Art. 6(1)(b))</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">2. Google Account Scopes &amp; Limited Use</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            SchoolLens England uses standard Google OAuth 2.0 / OpenID Connect directly and requests
            only basic identity scopes (<code className="mono">openid</code>,{" "}
            <code className="mono">email</code>, <code className="mono">profile</code>).
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              We <strong>never</strong> request access to Gmail messages, Google Drive files,
              Contacts, or Google Calendar.
            </li>
            <li>
              Google ID tokens are verified cryptographically against Google&apos;s public JWKS
              keys during sign-in; we do not store Google refresh tokens or access tokens on our
              servers.
            </li>
            <li>
              Your Google email is used solely to identify your synced shortlist and display your
              signed-in status in the navigation bar.
            </li>
          </ul>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">3. Cookies &amp; Essential Storage</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            SchoolLens England uses only strictly necessary cookies for authentication security
            (no analytics or marketing cookies):
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              <code className="mono">schoollens_oauth_state</code> — Short-lived (10-minute){" "}
              <code className="mono">HttpOnly</code> cookie protecting against CSRF and storing the
              PKCE verifier during the Google sign-in handshake. Deleted immediately after callback.
            </li>
            <li>
              <code className="mono">schoollens_session</code> — Strictly necessary{" "}
              <code className="mono">HttpOnly</code> HS256 JWT cookie keeping you signed in for up
              to 30 days. Deleted immediately when you click <strong>Sign out</strong>.
            </li>
          </ul>
        </section>
      </div>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">4. Infrastructure &amp; Sub-Processors</h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              <strong>Google Cloud Platform (europe-west1, Belgium):</strong> Hosts the application
              container (Cloud Run) and optional synced shortlist storage (Cloud Storage).
            </li>
            <li>
              <strong>Cloudflare CDN:</strong> Provides TLS encryption, DDoS protection, and edge
              caching for public school profile pages. Private endpoints (
              <code className="mono">/api/auth/*</code> and{" "}
              <code className="mono">/api/user/*</code>) are strictly bypassed from caching.
            </li>
            <li>
              <strong>OpenFreeMap:</strong> Serves public map tiles when you open the interactive
              UK Street Map view.
            </li>
          </ul>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">5. Your Rights &amp; Data Deletion</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Under UK GDPR, you have the right to access, correct, export, or erase your personal
            data at any time:
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              <strong>Delete synced shortlist data:</strong> Sign in, open{" "}
              <Link href="/shortlist" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                My Shortlist
              </Link>
              , and remove your saved entries (or clear all notes).
            </li>
            <li>
              <strong>End your session:</strong> Click <strong>Sign out</strong> in the top bar or
              on the{" "}
              <Link href="/signin" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Sign In page
              </Link>{" "}
              to erase your session cookie immediately.
            </li>
            <li>
              <strong>Revoke Google access:</strong> Remove SchoolLens England at any time from your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
              >
                Google Account Third-Party Permissions ↗
              </a>
              .
            </li>
          </ul>
        </section>
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">6. Public Government Data Attribution</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
          All school performance, admissions, attendance, inspection, workforce, finance, and
          postcode records displayed on SchoolLens England are official UK public sector datasets
          published by the Department for Education (DfE), Ofsted, and the Office for National
          Statistics (ONS) under the{" "}
          <a
            href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
          >
            Open Government Licence v3.0
          </a>
          . See our{" "}
          <Link href="/methodology" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
            Methodology &amp; Data Freshness
          </Link>{" "}
          page for full source citations and snapshot dates, or review our{" "}
          <Link href="/terms" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
            Terms of Use
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
