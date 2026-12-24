import type { Metadata } from "next";
import { formatClassDate, formatLongDate, tallyAttendance, todayInColombo } from "@ict/core";
import { StatCard } from "@/components/StatCard";
import { StudentPayments } from "@/components/StudentPayments";
import { loadSignedInStudent } from "@/lib/student-page";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Your attendance" };

export default async function StudentPage() {
  const session = await loadSignedInStudent();
  if (session.kind === "blocked") return session.blocked;
  if (!session.loaded.ok) return null;

  const loaded = session.loaded;
  const today = todayInColombo();
  const tally = tallyAttendance(loaded.classDays, loaded.presentDates, today);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-[var(--muted)]">{formatLongDate(today)}</p>
      <section className="grid grid-cols-2 gap-2">
        <StatCard label="Present" value={String(tally.presentDates.length)} tone="good" />
        <StatCard label="Holidays" value={String(tally.holidayDates.length)} tone="accent" />
      </section>
      <StudentPayments payments={loaded.payments} />
      <section className="student-panel student-panel-coral p-4">
        <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
          Holidays
        </h2>
        {tally.holidayDates.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">No holidays yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {tally.holidayDates.map((date) => (
              <li key={date} className="student-date-chip">
                {formatClassDate(date)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
