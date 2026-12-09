import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClassRoster } from "@/components/ClassRoster";
import { TeacherDashboard } from "@/components/TeacherDashboard";
import { getViewer } from "@/lib/auth";
import { loadTeacherClass } from "@/lib/class-data";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Teacher" };

export default async function TeacherPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/teacher");
  if (viewer.role !== "teacher") redirect("/student");

  const params = await searchParams;
  const loaded = await loadTeacherClass(params.day);
  if (!loaded.ok) {
    return (
      <main className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-4 py-16">
        <section className="panel space-y-3 p-6">
          <h1 className="text-2xl font-semibold">The class could not be loaded</h1>
          <p className="text-sm text-[var(--muted)]">{loaded.error}</p>
        </section>
      </main>
    );
  }

  return (
    <>
      <ClassRoster date={params.day} paramName="day" />
      <TeacherDashboard teacherName={viewer.displayName} data={loaded.data} />
    </>
  );
}
