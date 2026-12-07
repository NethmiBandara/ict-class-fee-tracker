import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readSupabaseConfig, type SupabaseConfig } from "./config";

const FILE_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

declare global {
  var __ictSupabaseEnvLoaded: boolean | undefined;
}

function parseEnvFile(contents: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

function searchStarts(): string[] {
  const starts = [process.cwd()];
  try {
    starts.push(path.dirname(fileURLToPath(import.meta.url)));
  } catch {
    // Bundlers may hide import.meta.url. process.cwd() still walks upward.
  }
  return starts;
}

/** Loads the three Supabase variables from a repo-root .env file. Does not override the process environment. */
export function loadSupabaseEnv(): void {
  if (globalThis.__ictSupabaseEnvLoaded) return;
  globalThis.__ictSupabaseEnvLoaded = true;

  const files: string[] = [];
  for (const start of searchStarts()) {
    let dir = start;
    for (let i = 0; i < 8; i++) {
      files.push(path.join(dir, ".env.local"), path.join(dir, ".env"));
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  const seen = new Set<string>();
  for (const file of files) {
    const resolved = path.resolve(file);
    if (seen.has(resolved) || !fs.existsSync(resolved)) continue;
    seen.add(resolved);
    let parsed: Record<string, string>;
    try {
      parsed = parseEnvFile(fs.readFileSync(resolved, "utf8"));
    } catch {
      continue;
    }
    for (const key of FILE_KEYS) {
      if (!process.env[key] && parsed[key]) process.env[key] = parsed[key];
    }
  }
}

export function getSupabaseConfig(): SupabaseConfig | null {
  loadSupabaseEnv();
  return readSupabaseConfig();
}
