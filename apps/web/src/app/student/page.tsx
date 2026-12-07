import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dayStatus, formatClassDate, formatLKR, formatLongDate, formatPeriod, tallyAttendance, todayInColombo } from "@ict/core";
import { SignOutButton } from "@/components/SignOutButton";
import { StatCard } from "@/components/StatCard";
import { StudentCheckIn } from "@/components/StudentCheckIn";
import { getViewer } from "@/lib/auth";
import { loadOwnRecord } from "@/lib/class-data";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Your record" };

export default async function StudentPage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/student");
  if (viewer.role !== "student") redirect("/teacher");

  const loaded = await loadOwnRecord(viewer.id);
  if (!loaded.ok) {
    return (
      <main className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-4 py-16">
        <section className="panel space-y-3 p-6">
          <h1 className="text-2xl font-semibold">Your record could not be loaded</h1>
          <p className="text-sm text-[var(--muted)]">{loaded.error}</p>
        </section>
      </main>
    );
  }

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
    "not-opened": "The teacher has not opened today. You can still check in.",
    upcoming: "Today has not started.",
  }[status];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <header className="page-hero">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Your record</p>
            <h1
              className="mt-2 text-3xl font-semibold"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              {viewer.displayName}
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Student ID <span className="font-mono font-semibold text-[var(--ink)]">{viewer.studentCode}</span>
            </p>
            <p className="text-sm text-[var(--muted)]">{formatLongDate(today)}</p>
          </div>
          <SignOutButton />
        </div>
      </header>

      <section className="panel space-y-3 p-4">
        <p className="text-sm font-semibold">{todayCopy}</p>
        <StudentCheckIn />
      </section>

      <section className="grid grid-cols-3 gap-2">
        <StatCard label="Present" value={String(tally.presentDates.length)} tone="good" />
        <StatCard label="Absent" value={String(tally.absentDates.length)} tone="warn" />
        <StatCard label="Holidays" value={String(tally.holidayDates.length)} tone="accent" />
      </section>

      <DateList title="Present" dates={tally.presentDates} empty="No present marks yet." />
      <DateList title="Absent" dates={tally.absentDates} empty="No absences. Holidays are not counted." />
      <DateList title="Holidays" dates={tally.holidayDates} empty="No holidays yet." />

      <section className="panel space-y-3 p-4">
        <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
          Payments
        </h2>
        {loaded.payments.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No payments yet.</p>
        ) : (
          <ul className="space-y-3">
            {loaded.payments.map((payment) => (
              <li key={payment.id} className="rounded-xl border border-[var(--line)] bg-white px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{formatPeriod(payment.period)}</p>
                    <p className="text-sm text-[var(--muted)]">{formatLKR(payment.amountLkr)}</p>
                    {payment.paidOn ? (
                      <p className="text-sm text-[var(--muted)]">Paid {formatClassDate(payment.paidOn)}</p>
                    ) : null}
                    {payment.note ? <p className="text-sm">{payment.note}</p> : null}
                  </div>
                  <span className={`badge ${payment.status === "paid" ? "badge-paid" : "badge-unpaid"}`}>
                    {payment.status === "paid" ? "Paid" : "Due"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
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
