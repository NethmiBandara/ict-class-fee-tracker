import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { loadAttendanceByNumber, loadOwnRecord } from "@/lib/class-data";
import { SetupGate } from "@/lib/setup";
import { readStudentSession } from "@/lib/student-session";

export async function loadSignedInStudent() {
  const blocked = await SetupGate();
  if (blocked) return { kind: "blocked" as const, blocked };

  const viewer = await getViewer();
  if (viewer?.role === "teacher") redirect("/teacher");

  const number = viewer?.role === "student" ? viewer.studentCode : await readStudentSession();
  if (!number) redirect("/login/student");

  const loaded = viewer?.role === "student"
    ? await loadOwnRecord(viewer.id)
    : await loadAttendanceByNumber(number);

  return { kind: "record" as const, loaded };
}
