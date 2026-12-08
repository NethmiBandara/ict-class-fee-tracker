import { createServiceClient } from "@ict/core/server";
import {
  dummyLegacyHash,
  matchesGoogleIdentity,
  verifyLegacyPassword,
  type GoogleIdentity,
} from "@ict/core";
import type { SupabaseClient } from "@supabase/supabase-js";

type LegacyRow = {
  email: string;
  password_hash: string;
  google_sub: string | null;
};

export type LegacyOpen = "opened" | "mismatch" | "unavailable";

async function legacyByEmail(email: string): Promise<LegacyRow | null> {
  const service = createServiceClient();
  if (!service) return null;
  const { data, error } = await service
    .from("users")
    .select("email, password_hash, google_sub")
    .eq("email", email)
    .maybeSingle();
  if (error || !data) return null;
  return data as LegacyRow;
}

async function authUserExists(email: string): Promise<boolean> {
  const service = createServiceClient();
  if (!service) return false;
  for (let page = 1; page <= 5; page += 1) {
    const listed = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (listed.error) return false;
    const users = listed.data?.users ?? [];
    if (users.some((user) => user.email?.toLowerCase() === email)) return true;
    if (users.length < 200) return false;
  }
  return false;
}

async function openExistingAuthSession(supabase: SupabaseClient, email: string): Promise<boolean> {
  if (!(await authUserExists(email))) return false;
  const service = createServiceClient();
  if (!service) return false;
  const link = await service.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link.data?.properties?.hashed_token;
  if (!tokenHash) return false;
  const verified = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  return !verified.error && Boolean(verified.data.session);
}

export async function openLegacyPasswordSession(
  supabase: SupabaseClient,
  email: string,
  password: string,
): Promise<LegacyOpen> {
  const account = await legacyByEmail(email);
  const matches = await verifyLegacyPassword(password, account?.password_hash ?? dummyLegacyHash());
  if (!account || !matches) return "mismatch";
  const opened = await openExistingAuthSession(supabase, email);
  return opened ? "opened" : "unavailable";
}

export async function openLegacyGoogleSession(
  supabase: SupabaseClient,
  profile: GoogleIdentity,
): Promise<LegacyOpen> {
  const account = await legacyByEmail(profile.email.trim().toLowerCase());
  const linked = account
    ? matchesGoogleIdentity(
        { email: account.email.toLowerCase(), googleSub: account.google_sub },
        profile,
      )
    : false;
  if (!account || !linked) return "mismatch";
  const opened = await openExistingAuthSession(supabase, account.email.toLowerCase());
  return opened ? "opened" : "unavailable";
}
