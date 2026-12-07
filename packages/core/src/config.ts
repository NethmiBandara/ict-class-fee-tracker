const ENV_NAMES = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export type SupabaseEnvName = (typeof ENV_NAMES)[number];

export type SupabaseConfig = {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
};

function read(name: SupabaseEnvName): string {
  return process.env[name]?.trim() ?? "";
}

function isPlaceholder(value: string): boolean {
  return (
    value.length === 0 ||
    value.includes("YOUR_PROJECT") ||
    value === "your-anon-key" ||
    value === "your-service-role-key"
  );
}

export function isUsableSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return true;
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

/** Reads server env only. Call loadSupabaseEnv() first when a root .env file should count. */
export function readSupabaseConfig(): SupabaseConfig | null {
  const url = read("SUPABASE_URL");
  const anonKey = read("SUPABASE_ANON_KEY");
  const serviceRoleKey = read("SUPABASE_SERVICE_ROLE_KEY");
  if (
    isPlaceholder(url) ||
    isPlaceholder(anonKey) ||
    isPlaceholder(serviceRoleKey) ||
    !isUsableSupabaseUrl(url)
  ) {
    return null;
  }
  return { url, anonKey, serviceRoleKey };
}
