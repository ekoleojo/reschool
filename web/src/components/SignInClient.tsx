"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AuthUser } from "@/lib/auth";
import { useAppContext } from "./CompareContext";

interface SignInClientProps {
  initialUser: AuthUser | null;
  googleConfigured: boolean;
  returnTo: string;
  errorCode: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  not_configured:
    "Google OAuth credentials (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET) are not configured yet on this server.",
  access_denied: "Google sign-in was cancelled. You can continue browsing without an account.",
  invalid_state: "Your sign-in session expired or did not match. Please try again.",
  expired_state: "Your sign-in request timed out. Please try again.",
  token_exchange_failed:
    "Could not complete Google token exchange. Check your Authorised Redirect URI in Google Cloud Console.",
  verification_failed: "Google ID token verification failed. Please try again.",
};

export function SignInClient({
  initialUser,
  googleConfigured,
  returnTo,
  errorCode,
}: SignInClientProps) {
  const router = useRouter();
  const { user, signOut } = useAppContext();
  const [signingOut, setSigningOut] = useState(false);

  const activeUser = user ?? initialUser;
  const errorMsg = errorCode
    ? ERROR_MESSAGES[errorCode] ?? `Sign-in failed (${errorCode}). Please try again.`
    : null;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    router.refresh();
  };

  return (
    <div style={{ maxWidth: 560, margin: "12px auto" }} className="stack-lg">
      <section className="panel stack-md" style={{ padding: "26px 28px" }}>
        <div>
          <h1 className="serif" style={{ margin: 0, fontSize: 26, lineHeight: 1.2 }}>
            {activeUser ? "Your Google Account" : "Sign in to SchoolLens England"}
          </h1>
          <p style={{ margin: "8px 0 0", fontSize: 14, color: "var(--ink-secondary)" }}>
            {activeUser
              ? "Your shortlist, tour dates, checklists, and recruitment notes sync automatically across devices."
              : "Use your personal Gmail or Google Workspace school email to sync your shortlist and tour/interview notes across devices—no Firebase required."}
          </p>
        </div>

        {errorMsg && (
          <div className="callout callout-warning">
            <strong>Sign-in notice:</strong> {errorMsg}
          </div>
        )}

        {activeUser ? (
          <div className="stack-md">
            <div
              className="kpi-cell"
              style={{
                padding: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{activeUser.name}</div>
                <div className="mono" style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  {activeUser.email}
                </div>
              </div>
              <span className="pill pill-success">Signed in with Google</span>
            </div>

            <div className="card-actions">
              <Link href="/shortlist" className="btn btn-primary">
                Open My Shortlist →
              </Link>
              <Link href="/" className="btn btn-soft">
                Explore Schools
              </Link>
              <button
                type="button"
                className="btn"
                disabled={signingOut}
                onClick={handleSignOut}
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        ) : (
          <div className="stack-md">
            <a
              id="btn-google-signin"
              href={`/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`}
              className="btn"
              style={{
                width: "100%",
                height: 44,
                fontSize: 14,
                fontWeight: 600,
                background: "#ffffff",
                borderColor: "var(--border-strong)",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>

            <div className="callout callout-info" style={{ fontSize: 12.5 }}>
              <strong>Privacy &amp; Access:</strong> Searching, ranking, viewing school profiles,
              and comparing schools never require an account. We only request your verified Google
              email and display name (<code className="mono">openid email profile</code>) to sync
              your personal shortlist. Read our{" "}
              <Link href="/privacy" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/terms" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Terms of Use
              </Link>
              .
            </div>

            {!googleConfigured && (
              <div className="kpi-cell" style={{ padding: 14, fontSize: 12.5 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>
                  Admin Setup Required (Google Cloud OAuth 2.0 — £0)
                </div>
                <ol style={{ margin: "0 0 8px", paddingLeft: 18, lineHeight: 1.6 }}>
                  <li>
                    In Google Cloud Console → <strong>APIs &amp; Services → Credentials</strong>,
                    create an <strong>OAuth 2.0 Client ID (Web application)</strong>.
                  </li>
                  <li>
                    Add Authorised Redirect URI:{" "}
                    <code className="mono">/api/auth/google/callback</code> (e.g.{" "}
                    <code className="mono">https://your-domain.co.uk/api/auth/google/callback</code>
                    ).
                  </li>
                  <li>
                    Set <code className="mono">AUTH_SECRET</code>,{" "}
                    <code className="mono">GOOGLE_CLIENT_ID</code>, and{" "}
                    <code className="mono">GOOGLE_CLIENT_SECRET</code> in{" "}
                    <code className="mono">web/.env.local</code> or Cloud Run env vars.
                  </li>
                </ol>
              </div>
            )}
          </div>
        )}
      </section>

      <div style={{ textAlign: "center", fontSize: 13 }}>
        <Link href={returnTo} style={{ color: "var(--brand-navy)", fontWeight: 600 }}>
          ← Continue browsing without signing in
        </Link>
      </div>
    </div>
  );
}
