import { NextResponse, type NextRequest } from "next/server";
import {
  GOOGLE_OAUTH_COOKIE,
  createGoogleOauth,
  googleAuthUrl,
  googleConfigured,
} from "@/lib/google-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }
  const path = value.split("?")[0];
  if (
    path === "/" ||
    path === "/teacher" ||
    path === "/student" ||
    path === "/student/details" ||
    path === "/classroom"
  ) {
    return path;
  }
  return "/";
}

export function GET(request: NextRequest) {
  const nextPath = safeNextPath(request.nextUrl.searchParams.get("next"));
  const back = new URL("/login", request.url);
  if (nextPath !== "/") back.searchParams.set("next", nextPath);

  if (!googleConfigured()) {
    back.searchParams.set("error", "google-not-configured");
    return NextResponse.redirect(back);
  }

  const oauth = createGoogleOauth(nextPath);
  if (!oauth) {
    back.searchParams.set("error", "google-not-configured");
    return NextResponse.redirect(back);
  }

  const response = NextResponse.redirect(googleAuthUrl({
    origin: request.nextUrl.origin,
    state: oauth.state,
    challenge: oauth.challenge,
  }));
  response.cookies.set(GOOGLE_OAUTH_COOKIE, oauth.seal, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 60 * 10,
  });
  return response;
}
