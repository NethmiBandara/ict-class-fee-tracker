import { createHmac, timingSafeEqual } from "node:crypto";
import { isStudentNumber } from "@ict/core";
import { cookies } from "next/headers";

export const STUDENT_COOKIE = "ict_student";
const MAX_AGE = 60 * 60 * 24 * 30;

function sealKey(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.AUTH_SECRET?.trim() || null;
}

export function sealStudentNumber(code: string): string | null {
  const key = sealKey();
  if (!key || !isStudentNumber(code)) return null;
  const body = Buffer.from(JSON.stringify({ code, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  const mac = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function openStudentNumber(token: string | undefined): string | null {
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
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      code?: string;
      exp?: number;
    };
    if (typeof parsed.code !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp <= Date.now() || !isStudentNumber(parsed.code)) return null;
    return parsed.code;
  } catch {
    return null;
  }
}

export function studentCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

export async function readStudentSession(): Promise<string | null> {
  const jar = await cookies();
  return openStudentNumber(jar.get(STUDENT_COOKIE)?.value);
}
