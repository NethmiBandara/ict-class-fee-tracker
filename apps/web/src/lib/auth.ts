import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase";

export type Viewer = {
  id: string;
  role: "teacher" | "student";
  displayName: string;
  studentCode: string | null;
  email: string;
};

export function safeNext(value: string, role: Viewer["role"]): string {
  if (value === "/classroom") return "/classroom";
  if (role === "teacher" && (value === "/teacher" || value.startsWith("/teacher?"))) {
    return "/teacher";
  }
  if (role === "student" && (value === "/student" || value.startsWith("/student?"))) {
    return "/student";
  }
  return role === "teacher" ? "/teacher" : "/student";
}

export async function readViewer(supabase: SupabaseClient): Promise<Viewer | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const profile = await supabase
    .from("profiles")
    .select("id, role, display_name, student_code, email")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile.error || !profile.data) return null;
  if (profile.data.role !== "teacher" && profile.data.role !== "student") {
    return null;
  }

  return {
    id: profile.data.id,
    role: profile.data.role,
    displayName: profile.data.display_name,
    studentCode: profile.data.student_code,
    email: profile.data.email,
  };
}

export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  return readViewer(supabase);
}
