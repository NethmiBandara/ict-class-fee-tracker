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
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="panel space-y-6 p-6">
        <StudentNumberForm />
      </section>
    </main>
  );
}
