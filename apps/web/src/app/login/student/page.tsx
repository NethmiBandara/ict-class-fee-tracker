import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudentNumberForm } from "@/components/StudentNumberForm";
import { getViewer } from "@/lib/auth";
import { SetupGate } from "@/lib/setup";
import { readStudentSession } from "@/lib/student-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Student login" };

export default async function StudentLoginPage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (viewer?.role !== "teacher" && (viewer?.role === "student" || (await readStudentSession()))) {
    redirect("/student");
  }

  return (
    <main className="student-stage">
      <section className="student-card">
        <div className="student-mark" aria-hidden="true">
          <span />
        </div>
        <h1>Student</h1>
        <StudentNumberForm featured />
      </section>
    </main>
  );
}
