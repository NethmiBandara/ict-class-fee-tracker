import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { SetupGate } from "@/lib/setup";
import { readStudentSession } from "@/lib/student-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HomePage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (viewer?.role === "teacher") redirect("/teacher");
  if (viewer?.role === "student" || (await readStudentSession())) redirect("/student");
  redirect("/login?account=student");
}
