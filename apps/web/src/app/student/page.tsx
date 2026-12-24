import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatClassDate, formatLongDate, tallyAttendance, todayInColombo } from "@ict/core";
import { SignOutButton } from "@/components/SignOutButton";
import { StatCard } from "@/components/StatCard";
import { StudentCheckIn } from "@/components/StudentCheckIn";
import { StudentLiveRefresh } from "@/components/StudentLiveRefresh";
import { StudentPayments } from "@/components/StudentPayments";
import { StudentPhoto } from "@/components/StudentPhoto";
import { StudentProfileForm } from "@/components/StudentProfileForm";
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
    ? await loadOwnRecord(viewer.id)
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

  return (
    <main className="student-home mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <StudentLiveRefresh />
      <header className="page-hero student-hero">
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
              Student number <span className="student-id">{loaded.studentCode}</span>
            </p>
            {loaded.school ? <p className="mt-1 text-sm text-[var(--muted)]">{loaded.school}</p> : null}
            {loaded.phones.length > 0 ? (
              <p className="text-sm text-[var(--muted)]">{loaded.phones.join(" · ")}</p>
            ) : null}
            <p className="text-sm text-[var(--muted)]">{formatLongDate(today)}</p>
          </div>
          <SignOutButton next="/login/student" />
        </div>
      </header>

      <StudentPhoto name={loaded.displayName} photoUrl={photoUrl} />

      <section className="student-panel student-panel-teal p-4">
        <StudentCheckIn code={loaded.studentCode} />
      </section>

      <section className="grid grid-cols-2 gap-2">
        <StatCard label="Present" value={String(tally.presentDates.length)} tone="good" />
        <StatCard label="Holidays" value={String(tally.holidayDates.length)} tone="accent" />
      </section>

      <StudentProfileForm name={loaded.displayName} phones={loaded.phones} school={loaded.school} />

      <DateList title="Present" dates={tally.presentDates} empty="No present marks yet." tone="teal" />
      <StudentPayments payments={loaded.payments} />
      <DateList title="Holidays" dates={tally.holidayDates} empty="No holidays yet." tone="coral" />
    </main>
  );
}

function DateList({
  title,
  dates,
  empty,
  tone,
}: {
  title: string;
  dates: string[];
  empty: string;
  tone: "teal" | "coral";
}) {
  return (
    <section className={`student-panel ${tone === "teal" ? "student-panel-teal" : "student-panel-coral"} p-4`}>
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        {title}
      </h2>
      {dates.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {dates.map((date) => (
            <li key={date} className="student-date-chip">
              {formatClassDate(date)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
