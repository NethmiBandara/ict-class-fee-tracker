import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dayStatus, formatClassDate, formatLongDate, tallyAttendance, todayInColombo } from "@ict/core";
import { SignOutButton } from "@/components/SignOutButton";
import { StatCard } from "@/components/StatCard";
import { StudentCheckIn } from "@/components/StudentCheckIn";
import { StudentPhoto } from "@/components/StudentPhoto";
import { getViewer } from "@/lib/auth";
import { loadAttendanceByNumber, loadOwnRecord } from "@/lib/class-data";
import { SetupGate } from "@/lib/setup";
import { loadStudentPhoto } from "@/lib/student-photo";
import { readStudentSession } from "@/lib/student-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Your attendance" };

export default async function StudentPage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (viewer?.role === "teacher") redirect("/teacher");

  const number = viewer?.role === "student" ? viewer.studentCode : await readStudentSession();
  if (!number) redirect("/login/student");

  const loaded = viewer?.role === "student"
    ? await loadOwnRecord(viewer.id).then((result) =>
        result.ok
          ? {
              ok: true as const,
              displayName: viewer.displayName,
              studentCode: viewer.studentCode ?? number,
              classDays: result.classDays,
              presentDates: result.presentDates,
            }
          : result,
      )
    : await loadAttendanceByNumber(number);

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
  const today = todayInColombo();
  const tally = tallyAttendance(loaded.classDays, loaded.presentDates, today);
  const todayKind = loaded.classDays.find((day) => day.classDate === today)?.kind ?? null;
  const status = dayStatus({
    kind: todayKind,
    date: today,
    today,
    present: loaded.presentDates.includes(today),
  });
  const todayCopy = {
    present: "You are marked present today.",
    absent: "Today is a class day and you are not marked present yet.",
    holiday: "Today is a holiday. It is not an absence.",
    "not-opened": "Today is not opened yet. You can still check in.",
    upcoming: "Today has not started.",
  }[status];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <header className="page-hero">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Your attendance</p>
            <h1
              className="mt-2 text-3xl font-semibold"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              {loaded.displayName}
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Student number <span className="font-mono font-semibold text-[var(--ink)]">{loaded.studentCode}</span>
            </p>
            <p className="text-sm text-[var(--muted)]">{formatLongDate(today)}</p>
          </div>
          <SignOutButton next="/login/student" />
        </div>
      </header>

      <StudentPhoto name={loaded.displayName} photoUrl={photoUrl} />

      <section className="panel space-y-3 p-4">
        <p className="text-sm font-semibold">{todayCopy}</p>
        <StudentCheckIn code={loaded.studentCode} />
      </section>

      <section className="grid grid-cols-3 gap-2">
        <StatCard label="Present" value={String(tally.presentDates.length)} tone="good" />
        <StatCard label="Absent" value={String(tally.absentDates.length)} tone="warn" />
        <StatCard label="Holidays" value={String(tally.holidayDates.length)} tone="accent" />
      </section>

      <DateList title="Present" dates={tally.presentDates} empty="No present marks yet." />
      <DateList title="Absent" dates={tally.absentDates} empty="No absences. Holidays are not counted." />
      <DateList title="Holidays" dates={tally.holidayDates} empty="No holidays yet." />
    </main>
  );
}

function DateList({ title, dates, empty }: { title: string; dates: string[]; empty: string }) {
  return (
    <section className="panel p-4">
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        {title}
      </h2>
      {dates.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-1 text-sm">
          {dates.map((date) => (
            <li key={date}>{formatClassDate(date)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
