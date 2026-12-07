import { createSupabaseServerClient } from "@/lib/supabase";

export type Viewer = {
  id: string;
  role: "teacher" | "student";
  displayName: string;
  studentCode: string | null;
  email: string;
};

export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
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
