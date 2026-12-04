import { NextRequest, NextResponse } from "next/server";
import {
  createOAuthTransaction,
  getAppOrigin,
  isGoogleAuthConfigured,
  OAUTH_TX_COOKIE_NAME,
  sanitizeReturnTo,
  signOAuthTxCookie,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request.url, request.headers);
  const returnTo = sanitizeReturnTo(
    new URL(request.url).searchParams.get("returnTo")
  );

  if (!isGoogleAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/signin?error=not_configured&returnTo=${encodeURIComponent(returnTo)}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
  const redirectUri = `${origin}/api/auth/google/callback`;
  const { state, nonce, codeVerifier, codeChallenge } = createOAuthTransaction();

  const txJwt = await signOAuthTxCookie({
    state,
    nonce,
    codeVerifier,
    returnTo,
  });

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("nonce", nonce);
  googleAuthUrl.searchParams.set("code_challenge", codeChallenge);
  googleAuthUrl.searchParams.set("code_challenge_method", "S256");
  googleAuthUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleAuthUrl.toString());
  response.cookies.set(OAUTH_TX_COOKIE_NAME, txJwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}
