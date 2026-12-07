/**
 * Direct Google OAuth 2.0 / OpenID Connect (PKCE + JWKS verification)
 * Zero Firebase required — uses stateless HttpOnly HS256 JWT session cookies.
 */

import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}

export const SESSION_COOKIE_NAME = "schoollens_session";
export const OAUTH_TX_COOKIE_NAME = "schoollens_oauth_tx";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

function getAuthSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    (process.env.NODE_ENV !== "production"
      ? "schoollens-local-dev-secret-change-in-production-32chars"
      : "");
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET must be set to at least 32 random characters in production."
    );
  }
  return new TextEncoder().encode(secret);
}

export function getAppOrigin(requestUrl?: string, headers?: Headers): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (headers) {
    const fwdHost = headers.get("x-forwarded-host") || headers.get("host");
    if (fwdHost && !fwdHost.startsWith("0.0.0.0")) {
      const proto =
        headers.get("x-forwarded-proto") ||
        (fwdHost.startsWith("localhost") || fwdHost.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${fwdHost}`;
    }
  }
  if (requestUrl) {
    const u = new URL(requestUrl);
    return `${u.protocol}//${u.host}`;
  }
  return "http://localhost:3000";
}

export function createOAuthTransaction() {
  const state = crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(24).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { state, nonce, codeVerifier, codeChallenge };
}

export async function signOAuthTxCookie(payload: {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getAuthSecretKey());
}

export async function verifyOAuthTxCookie(token: string): Promise<{
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey());
    if (
      typeof payload.state !== "string" ||
      typeof payload.nonce !== "string" ||
      typeof payload.codeVerifier !== "string"
    ) {
      return null;
    }
    return {
      state: payload.state,
      nonce: payload.nonce,
      codeVerifier: payload.codeVerifier,
      returnTo: sanitizeReturnTo(
        typeof payload.returnTo === "string" ? payload.returnTo : "/"
      ),
    };
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string
): Promise<AuthUser> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured");

  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });

  if (payload.nonce !== expectedNonce) {
    throw new Error("OIDC nonce mismatch");
  }
  if (payload.email_verified !== true || typeof payload.email !== "string") {
    throw new Error("Google account email is not verified");
  }
  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("Missing Google subject identifier");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    name: typeof payload.name === "string" ? payload.name : payload.email.split("@")[0],
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}

export async function signSessionToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    sub: user.sub,
    email: user.email,
    name: user.name,
    picture: user.picture,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getAuthSecretKey());
}

export async function verifySessionToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey());
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : payload.email,
      picture: typeof payload.picture === "string" ? payload.picture : null,
    };
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw) return "/";
  // Only allow safe relative paths within this app (blocks //evil.com and https://evil.com)
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  };
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS?.trim() ?? "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = getAdminEmails();
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export function isAuthorizedAdminRequest(
  request: Request,
  sessionUser: AuthUser | null
): boolean {
  if (sessionUser && isAdminEmail(sessionUser.email)) {
    return true;
  }

  const configuredKey = process.env.ADMIN_API_KEY?.trim();
  const providedKey = request.headers.get("x-admin-key")?.trim();
  if (configuredKey && configuredKey.length >= 16 && providedKey) {
    const a = Buffer.from(configuredKey);
    const b = Buffer.from(providedKey);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  return false;
}
