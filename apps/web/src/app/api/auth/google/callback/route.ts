import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { getSupabaseConfig } from "@ict/core/env";
import { NextResponse, type NextRequest } from "next/server";
import { readViewer, safeNext } from "@/lib/auth";
import {
  GOOGLE_OAUTH_COOKIE,
  exchangeGoogleCode,
  readGoogleOauth,
  sameSecret,
} from "@/lib/google-oauth";
import { openLegacyGoogleSession } from "@/lib/legacy-account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CookieToSet = { name: string; value: string; options: CookieOptions };

function loginRedirect(origin: string, error: string, nextPath: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", error);
  if (nextPath !== "/") url.searchParams.set("next", nextPath);
  const response = NextResponse.redirect(url);
  response.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const oauth = readGoogleOauth(request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value);
  const nextPath = oauth?.next && oauth.next.startsWith("/") ? oauth.next : "/";
  const returnedState = url.searchParams.get("state") || "";
  const code = url.searchParams.get("code") || "";

  if (url.searchParams.get("error") || !oauth || !code) {
    return loginRedirect(
      url.origin,
      url.searchParams.get("error") === "access_denied" ? "google-denied" : "google-invalid",
      nextPath,
    );
  }
  if (!sameSecret(oauth.state, returnedState)) {
    return loginRedirect(url.origin, "google-invalid", nextPath);
  }

  const config = getSupabaseConfig();
  if (!config) return loginRedirect(url.origin, "google-unavailable", nextPath);

  const jar = new Map<string, CookieToSet>();
  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          jar.set(cookie.name, cookie);
          request.cookies.set(cookie.name, cookie.value);
        }
      },
    },
  });

  try {
    const profile = await exchangeGoogleCode({
      origin: url.origin,
      code,
      verifier: oauth.verifier,
    });
    if (!profile) return loginRedirect(url.origin, "google-invalid", nextPath);
    if (!profile.emailVerified) return loginRedirect(url.origin, "google-unverified", nextPath);

    const opened = await openLegacyGoogleSession(supabase, profile);
    if (opened === "mismatch") return loginRedirect(url.origin, "google-taken", nextPath);
    if (opened !== "opened") return loginRedirect(url.origin, "google-unavailable", nextPath);

    const viewer = await readViewer(supabase);
    if (!viewer) return loginRedirect(url.origin, "google-unavailable", nextPath);

    const destination = NextResponse.redirect(new URL(safeNext(nextPath, viewer.role), url.origin));
    for (const cookie of jar.values()) {
      destination.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    destination.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth/google",
      maxAge: 0,
    });
    return destination;
  } catch {
    console.error("Google sign-in could not be completed.");
    return loginRedirect(url.origin, "google-invalid", nextPath);
  }
}
