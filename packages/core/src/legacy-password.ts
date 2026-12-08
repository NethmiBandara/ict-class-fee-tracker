import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export type LegacyIdentity = {
  email: string;
  googleSub: string | null;
};

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
};

/** A real scrypt hash of a password that is not used by any account. */
const DUMMY_HASH =
  "scrypt$bd4b5219f388d9db2c83378a370a9672$078a84b9f45c19a85ff81ef477685a9dc9b8f525358a24157b554c9757eaa9060c854c1d7276de7f54a0665e68c7ed62889c4616df15f590f49a7c7eaedbb290";

export function dummyLegacyHash(): string {
  return DUMMY_HASH;
}

export async function hashLegacyPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyLegacyPassword(password: string, stored: string): Promise<boolean> {
  if (password.length < 1 || password.length > 200) return false;
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

const GOOGLE_SUB_RE = /^[A-Za-z0-9_-]{1,255}$/;

/** The original class account matches this Google profile. Does not link a new one. */
export function matchesGoogleIdentity(account: LegacyIdentity, profile: GoogleIdentity): boolean {
  if (!profile.emailVerified) return false;
  if (!GOOGLE_SUB_RE.test(profile.sub)) return false;
  const email = profile.email.trim().toLowerCase();
  if (account.email !== email) return false;
  if (account.googleSub && account.googleSub !== profile.sub) return false;
  return true;
}
