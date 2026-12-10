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
          <svg className="student-mark-icon" viewBox="0 0 72 72" fill="none">
            <circle cx="30" cy="24" r="10" fill="#2f80ed" />
            <path d="M12 56c2.2-13 9.2-19.5 18-19.5S45.8 43 48 56" fill="#1f6fd6" />
            <rect x="40" y="34" width="22" height="16" rx="3.5" fill="#0f8a7e" />
            <path d="M44.5 40.5h13M44.5 44.5h8.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
        <h1>Student</h1>
        <StudentNumberForm featured />
      </section>
    </main>
  );
}
