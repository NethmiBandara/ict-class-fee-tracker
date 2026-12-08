import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const GOOGLE_OAUTH_COOKIE = "ict_google_oauth";

type OauthSeal = {
  state: string;
  verifier: string;
  next: string;
  exp: number;
};

const ERRORS: Record<string, string> = {
  "google-denied": "Google sign-in was cancelled.",
  "google-invalid": "Google sign-in could not be completed. Try again.",
  "google-unverified": "That Google account has no verified email.",
  "google-not-configured": "Google sign-in is not set up on this server yet.",
  "google-taken": "That Google account is not the one linked to this class.",
  "google-unavailable": "Google was recognized, but sign-in could not be finished. Try again.",
};

export function googleErrorMessage(code: string | undefined): string | undefined {
  if (!code) return undefined;
  return ERRORS[code];
}

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

function sealKey(): string | null {
  return process.env.AUTH_SECRET?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim() || null;
}

function seal(payload: OauthSeal): string | null {
  const key = sealKey();
  if (!key) return null;
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function readGoogleOauth(token: string | undefined): OauthSeal | null {
  const key = sealKey();
  if (!key || !token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = createHmac("sha256", key).update(body).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  let parsed: Partial<OauthSeal>;
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<OauthSeal>;
  } catch {
    return null;
  }
  if (
    typeof parsed.state !== "string" ||
    typeof parsed.verifier !== "string" ||
    typeof parsed.next !== "string" ||
    typeof parsed.exp !== "number" ||
    parsed.exp * 1000 <= Date.now()
  ) {
    return null;
  }
  return {
    state: parsed.state,
    verifier: parsed.verifier,
    next: parsed.next,
    exp: parsed.exp,
  };
}

export function sameSecret(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createGoogleOauth(nextPath: string): { seal: string; state: string; challenge: string } | null {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(24).toString("hex");
  const sealed = seal({
    state,
    verifier,
    next: nextPath,
    exp: Math.floor(Date.now() / 1000) + 60 * 10,
  });
  if (!sealed) return null;
  return { seal: sealed, state, challenge };
}

export function googleRedirectUri(origin: string): string {
  return `${origin}/api/auth/google/callback`;
}

export function googleAuthUrl(input: { origin: string; state: string; challenge: string }): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID?.trim() || "");
  url.searchParams.set("redirect_uri", googleRedirectUri(input.origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("code_challenge", input.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export type GoogleProfile = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

export async function exchangeGoogleCode(input: {
  origin: string;
  code: string;
  verifier: string;
}): Promise<GoogleProfile | null> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: process.env.GOOGLE_CLIENT_ID?.trim() || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
    redirect_uri: googleRedirectUri(input.origin),
    grant_type: "authorization_code",
    code_verifier: input.verifier,
  });
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!tokenResponse.ok) return null;
  const token = (await tokenResponse.json()) as { access_token?: string };
  if (!token.access_token) return null;

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!profileResponse.ok) return null;
  const profile = (await profileResponse.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
  };
  if (!profile.sub || !profile.email) return null;
  return {
    sub: profile.sub,
    email: profile.email,
    emailVerified: profile.email_verified === true || profile.email_verified === "true",
    name: profile.name || "",
  };
}
