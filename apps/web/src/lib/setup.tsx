import { getSupabaseConfig } from "@ict/core/env";
import { getDatabaseStatus } from "@ict/core/server";
import { SetupState } from "@/components/SetupState";

export async function SetupGate() {
  const status = await getDatabaseStatus();
  if (status === "ok") return null;
  const config = getSupabaseConfig();
  let host: string | null = null;
  if (config) {
    try {
      host = new URL(config.url).host;
    } catch {
      host = null;
    }
  }
  return <SetupState kind={status} host={host} />;
}
