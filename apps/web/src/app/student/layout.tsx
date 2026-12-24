import { SignOutButton } from "@/components/SignOutButton";
import { StudentLiveRefresh } from "@/components/StudentLiveRefresh";
import { StudentTabPanel, StudentTabs } from "@/components/StudentTabs";
import { loadSignedInStudent } from "@/lib/student-page";
import { loadStudentPhoto } from "@/lib/student-photo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await loadSignedInStudent();
  if (session.kind === "blocked") return session.blocked;

  const loaded = session.loaded;
  if (!loaded.ok) {
    return (
      <main className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-4 py-16">
        <section className="panel space-y-3 p-6">
          <h1 className="text-2xl font-semibold">Attendance could not be loaded</h1>
          <p className="text-sm text-[var(--muted)]">{loaded.error}</p>
        </section>
      </main>
    );
  }

  const photoUrl = await loadStudentPhoto(loaded.studentCode);
  const initial = loaded.displayName.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <main className="student-home mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <StudentLiveRefresh />
      <header className="page-hero student-hero student-hero-enter">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="student-hero-photo" src={photoUrl} alt="" />
            ) : (
              <span className="student-hero-photo student-photo-empty" aria-hidden>
                {initial}
              </span>
            )}
            <div className="min-w-0">
              <p className="eyebrow">ICT class</p>
              <h1
                className="mt-2 text-3xl font-semibold"
                style={{ fontFamily: "var(--font-display), serif" }}
              >
                {loaded.displayName}
              </h1>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Student number <span className="student-id">{loaded.studentCode}</span>
              </p>
              {loaded.school ? <p className="mt-1 text-sm text-[var(--muted)]">{loaded.school}</p> : null}
              {loaded.phones.length > 0 ? (
                <p className="text-sm text-[var(--muted)]">{loaded.phones.join(" · ")}</p>
              ) : null}
            </div>
          </div>
          <SignOutButton next="/login/student" />
        </div>
      </header>
      <StudentTabs />
      <StudentTabPanel>{children}</StudentTabPanel>
    </main>
  );
}
