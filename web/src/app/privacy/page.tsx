import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy & Cookie Notice",
  description:
    "How ReSchool (reschool.uk) handles your privacy, Google Sign-In OAuth 2.0 scopes, strictly necessary cookies, localStorage keys, and optional Mylist cloud sync under UK GDPR and PECR.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Privacy Policy &amp; Cookie Notice</h1>
          <p className="hero-lead">
            ReSchool (<span className="mono">reschool.uk</span>) is designed to be useful without
            creating an account. This notice explains what minimal personal data, strictly necessary
            cookies, and browser storage are used under UK GDPR and PECR.
          </p>
        </div>
        <div className="pill pill-neutral mono">Last updated: December 2026</div>
      </section>

      <div className="callout callout-info">
        <strong>Summary:</strong> You can browse, search, filter, rank, compare, and print school
        briefing packs without signing in. We do <strong>not</strong> run advertising networks,
        marketing tracking pixels, or third-party cross-site cookies, and we never sell or rent
        personal data.
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">1. Data We Process &amp; Lawful Basis</h2>
        <div className="table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Data Processed</th>
                <th>Storage &amp; Retention</th>
                <th>UK GDPR Lawful Basis</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Public School Research</strong>
                </td>
                <td>
                  No account or identity data. UK postcodes entered in search are resolved
                  server-side to calculate straight-line distances and are not linked to an
                  identity.
                </td>
                <td>Not stored as personal data; public pages are cached at the CDN edge.</td>
                <td>Legitimate interests (Art. 6(1)(f))</td>
              </tr>
              <tr>
                <td>
                  <strong>Local Mylist, Compare &amp; View Mode (Signed Out)</strong>
                </td>
                <td>
                  Selected view mode (<code className="mono">Parent</code>,{" "}
                  <code className="mono">Student</code>, or <code className="mono">Teacher</code>),
                  compared URNs, and saved Mylist entries/notes.
                </td>
                <td>
                  Stored only in your browser&apos;s <code className="mono">localStorage</code>{" "}
                  until you clear browser site data. Never transmitted to our servers while signed
                  out.
                </td>
                <td>User-requested local functionality (PECR strictly necessary)</td>
              </tr>
              <tr>
                <td>
                  <strong>Optional Google Sign-In (OAuth 2.0 / OIDC)</strong>
                </td>
                <td>
                  Google unique subject ID (<code className="mono">sub</code>), verified email
                  address, display name, and profile photo URL (non-sensitive scopes:{" "}
                  <code className="mono">openid email profile</code> only).
                </td>
                <td>
                  Held in a signed, <code className="mono">HttpOnly</code>,{" "}
                  <code className="mono">Secure</code>, <code className="mono">SameSite=Lax</code>{" "}
                  session cookie (<code className="mono">schoollens_session</code>) valid for up to{" "}
                  <strong>7 days</strong>, or cleared immediately when you click{" "}
                  <strong>Sign out</strong>.
                </td>
                <td>Contract / requested service (Art. 6(1)(b))</td>
              </tr>
              <tr>
                <td>
                  <strong>Cross-Device Mylist Sync (Signed In)</strong>
                </td>
                <td>
                  Your saved school URNs, stage tags, open-day or interview dates, checklist ticks,
                  and personal notes.
                </td>
                <td>
                  Stored as a private JSON object (<code className="mono">users/&#123;sub&#125;.json</code>)
                  in Google Cloud Storage (<code className="mono">europe-west1</code>, Belgium / EEA)
                  until you clear your Mylist or request deletion.
                </td>
                <td>Contract / requested service (Art. 6(1)(b))</td>
              </tr>
              <tr>
                <td>
                  <strong>Contact Form Enquiries</strong>
                </td>
                <td>Your name, email address, topic, and message submitted via <code className="mono">/contact</code>.</td>
                <td>
                  Processed only to respond to your enquiry, data-correction report, or privacy
                  request, and deleted once resolved.
                </td>
                <td>Legitimate interests (Art. 6(1)(f)) / Legal obligation (Art. 6(1)(c))</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">2. Google Account Scopes &amp; Limited Use</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            ReSchool integrates directly with Google OAuth 2.0 / OpenID Connect (PKCE{" "}
            <code className="mono">S256</code>) and requests only basic identity scopes (
            <code className="mono">openid</code>, <code className="mono">email</code>,{" "}
            <code className="mono">profile</code>).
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
              Your Google account ID and email are used solely to authenticate your session and sync
              your private <Link href="/shortlist" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>Mylist</Link> across devices.
            </li>
          </ul>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">3. Strictly Necessary Cookies &amp; Local Storage (PECR)</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Under the UK Privacy and Electronic Communications Regulations (PECR), we use{" "}
            <strong>only strictly necessary cookies and local storage</strong> requested by the
            user—so no intrusive consent popup is needed unless optional analytics or advertising
            are introduced in future.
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
              <code className="mono">schoollens_oauth_tx</code> (Cookie, 10 minutes) —{" "}
              <code className="mono">HttpOnly; Secure; SameSite=Lax</code> anti-CSRF state, OIDC
              nonce, and PKCE verifier used only during Google Sign-In. Deleted immediately after
              callback.
            </li>
            <li>
              <code className="mono">schoollens_session</code> (Cookie, 7 days) —{" "}
              <code className="mono">HttpOnly; Secure; SameSite=Lax</code> signed HS256 JWT set
              only when you sign in with Google. Deleted immediately on <strong>Sign out</strong>.
            </li>
            <li>
              <code className="mono">schoollens_persona_v1</code>,{" "}
              <code className="mono">schoollens_compare_v1</code>,{" "}
              <code className="mono">schoollens_shortlist_v1</code> (Browser{" "}
              <code className="mono">localStorage</code>) — Stores your chosen{" "}
              <code className="mono">Parent / Student / Teacher</code> view, compared schools, and
              local Mylist notes directly on your device.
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
              <strong>Google Cloud Platform (europe-west1, Belgium / EEA):</strong> Hosts the web
              application (Cloud Run) and private signed-in Mylist storage (Cloud Storage).
            </li>
            <li>
              <strong>Cloudflare CDN:</strong> Provides TLS encryption, DDoS protection, and edge
              caching for public school pages. Private and authenticated endpoints (
              <code className="mono">/api/auth/*</code>, <code className="mono">/api/user/*</code>,{" "}
              <code className="mono">/api/contact</code>, <code className="mono">/signin</code>, and{" "}
              <code className="mono">/shortlist</code>) are strictly excluded from caching (
              <code className="mono">Cache-Control: no-store</code>). Cloudflare may set a strictly
              necessary security cookie if automated bot protection is triggered.
            </li>
            <li>
              <strong>OpenStreetMap (<code className="mono">tile.openstreetmap.org</code>):</strong>{" "}
              Loads public UK street map tiles on demand only when you click the{" "}
              <strong>UK Map</strong> view.
            </li>
          </ul>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">5. Your UK GDPR Rights &amp; Data Controller</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            <strong>Data Controller:</strong> ReSchool (<span className="mono">reschool.uk</span>).
            Under UK GDPR you have the right to access, correct, export, or erase your personal data
            at any time:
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
              <strong>Delete synced Mylist data:</strong> Sign in, open{" "}
              <Link href="/shortlist" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Mylist
              </Link>
              , and remove your saved entries, or contact{" "}
              <a
                href="mailto:hello@reschool.uk"
                style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
              >
                hello@reschool.uk
              </a>{" "}
              to request full erasure of your stored GCS record.
            </li>
            <li>
              <strong>End your session:</strong> Click <strong>Sign out</strong> in the header or on
              the{" "}
              <Link href="/signin" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Sign In page
              </Link>{" "}
              to delete <code className="mono">schoollens_session</code> immediately.
            </li>
            <li>
              <strong>Revoke Google access:</strong> Disconnect ReSchool at any time via{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
              >
                Google Account Permissions ↗
              </a>
              .
            </li>
            <li>
              <strong>Right to complain:</strong> If you have concerns about how we handle personal
              data, please contact us first via{" "}
              <Link href="/contact" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                our Contact page
              </Link>
              ; you also have the right to complain to the UK Information Commissioner&apos;s Office
              at{" "}
              <a
                href="https://ico.org.uk/make-a-complaint/"
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
              >
                ico.org.uk ↗
              </a>
              .
            </li>
          </ul>
        </section>
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">6. Official Public-Sector School Data (OGL v3.0)</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
          All school performance, admissions, attendance, inspection, workforce, finance, headteacher
          directory, and postcode records displayed on ReSchool are official UK public sector
          datasets published by the Department for Education (DfE), Ofsted, and the Office for
          National Statistics (ONS) under the{" "}
          <a
            href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
          >
            Open Government Licence v3.0
          </a>
          . Public headteacher names are displayed strictly in their official public capacity as
          published on GIAS. See our{" "}
          <Link href="/methodology" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
            Methodology &amp; Audit Log
          </Link>{" "}
          for source citations, or review our{" "}
          <Link href="/terms" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
            Terms of Use
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
