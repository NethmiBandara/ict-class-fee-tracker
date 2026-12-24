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
      <DateList title="Present" dates={tally.presentDates} empty="No present marks yet." tone="teal" />
      <StudentPayments payments={loaded.payments} />
      <DateList title="Holidays" dates={tally.holidayDates} empty="No holidays yet." tone="coral" />
    </div>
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
