import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase";

export type Viewer = {
  id: string;
  role: "teacher" | "student";
  displayName: string;
  studentCode: string | null;
  email: string;
};

function teacherNext(value: string): string | null {
  const path = value.split("?")[0];
  if (
    path === "/teacher" ||
    path === "/dashboard" ||
    path === "/classes" ||
    path === "/records" ||
    path === "/reports" ||
    path.startsWith("/classes/")
  ) {
    return value;
  }
  return null;
}

export function safeNext(value: string, role: Viewer["role"]): string {
  if (value === "/classroom") return "/classroom";
  if (role === "teacher") return teacherNext(value) ?? "/dashboard";
  if (
    role === "student" &&
    (value === "/student" ||
      value.startsWith("/student?") ||
      value === "/student/details" ||
      value.startsWith("/student/details?"))
  ) {
    return value.startsWith("/student/details") ? "/student/details" : "/student";
  }
  return "/student";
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
