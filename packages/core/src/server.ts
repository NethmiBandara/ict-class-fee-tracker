import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./env";

export {
  dummyLegacyHash,
  hashLegacyPassword,
  matchesGoogleIdentity,
  verifyLegacyPassword,
  type GoogleIdentity,
  type LegacyIdentity,
} from "./legacy-password";

export type HealthReport = {
  ok: boolean;
  configured: boolean;
  mode: "remote" | "unconfigured";
  engine: "supabase";
  counts?: {
    students: number;
    attendance: number;
    holidays: number;
    payments: number;
  };
  error?: string;
};

export function createAnonClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createServiceClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function safeMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/jwt|api key|service_role|password authentication/i.test(message)) {
    return "Supabase rejected the server credentials.";
  }
  if (isMissingSchema(message)) {
    return "The tuition tables are missing. Run supabase/migrations in the Supabase SQL editor.";
  }
  return message.length > 180 ? "Supabase could not be reached." : message;
}

function isMissingSchema(message: string): boolean {
  return /does not exist|schema cache|could not find the function|PGRST202|PGRST205|42P01/i.test(
    message,
  );
}

async function countRows(
  service: SupabaseClient,
  table: "profiles" | "class_days" | "tuition_attendance" | "tuition_payments",
  filter?: { column: string; value: string },
): Promise<number> {
  let query = service.from(table).select("*", { count: "exact", head: true });
  if (filter) query = query.eq(filter.column, filter.value);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getHealthReport(): Promise<HealthReport> {
  if (!getSupabaseConfig()) {
    return {
      ok: true,
      configured: false,
      mode: "unconfigured",
      engine: "supabase",
    };
  }

  const service = createServiceClient();
  if (!service) {
    return {
      ok: true,
      configured: false,
      mode: "unconfigured",
      engine: "supabase",
    };
  }

  try {
    const [students, holidays, attendance, payments] = await Promise.all([
      countRows(service, "profiles", { column: "role", value: "student" }),
      countRows(service, "class_days", { column: "kind", value: "holiday" }),
      countRows(service, "tuition_attendance"),
      countRows(service, "tuition_payments"),
    ]);
    return {
      ok: true,
      configured: true,
      mode: "remote",
      engine: "supabase",
      counts: { students, attendance, holidays, payments },
    };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      mode: "remote",
      engine: "supabase",
      error: safeMessage(error),
    };
  }
}

export type DatabaseStatus = "unconfigured" | "missing-migration" | "unreachable" | "ok";

export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  const supabase = createAnonClient();
  if (!supabase) return "unconfigured";
  const { error } = await supabase.rpc("teacher_exists");
  if (!error) return "ok";
  if (isMissingSchema(error.message)) return "missing-migration";
  return "unreachable";
}

export async function teacherAccountExists(): Promise<boolean> {
  const supabase = createAnonClient();
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("teacher_exists");
  if (error) return false;
  return Boolean(data);
}
