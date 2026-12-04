import { NextRequest, NextResponse } from "next/server";
import {
  getAppOrigin,
  isGoogleAuthConfigured,
  OAUTH_TX_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  signSessionToken,
  verifyGoogleIdToken,
  verifyOAuthTxCookie,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request.url, request.headers);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const failRedirect = (reason: string) => {
    const res = NextResponse.redirect(
      `${origin}/signin?error=${encodeURIComponent(reason)}`
    );
    res.cookies.delete(OAUTH_TX_COOKIE_NAME);
    return res;
  };

  if (oauthError) return failRedirect(oauthError);
  if (!isGoogleAuthConfigured()) return failRedirect("not_configured");
  if (!code || !state) return failRedirect("missing_code");

  const txCookie = request.cookies.get(OAUTH_TX_COOKIE_NAME)?.value;
  if (!txCookie) return failRedirect("expired_state");

  const tx = await verifyOAuthTxCookie(txCookie);
  if (!tx || tx.state !== state) return failRedirect("invalid_state");

  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: tx.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      return failRedirect("token_exchange_failed");
    }

    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    if (!tokenJson.id_token) {
      return failRedirect("missing_id_token");
    }

    const user = await verifyGoogleIdToken(tokenJson.id_token, tx.nonce);
    const sessionJwt = await signSessionToken(user);

    const response = NextResponse.redirect(`${origin}${tx.returnTo}`);
    response.cookies.set(SESSION_COOKIE_NAME, sessionJwt, sessionCookieOptions());
    response.cookies.delete(OAUTH_TX_COOKIE_NAME);
    return response;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return failRedirect("verification_failed");
  }
}
