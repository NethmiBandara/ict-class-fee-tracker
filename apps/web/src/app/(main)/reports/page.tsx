import Link from "next/link";
import { Suspense } from "react";
import { AttendanceReport } from "@/components/AttendanceReport";
import { ClassRoster } from "@/components/ClassRoster";
import { BarChart, IncomeChart } from "@/components/IncomeChart";
import { StatCard } from "@/components/StatCard";
import { StudentName } from "@/components/StudentName";
import { YearPicker } from "@/components/YearPicker";
import { dayCountLabel, formatClassDay, formatLKR, monthLabel, parseYear, SHORT_MONTHS } from "@/lib/format";
import {
  getAnnualAttendance,
  getAnnualStats,
  getClassAnnualStats,
  getMonthlyIncomeForYear,
  listStudentLastPayments,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; view?: string; classId?: string; attended?: string }>;
}) {
  const params = await searchParams;
  const year = parseYear(params);
  const view = params.view === "student" ? "student" : "class";
  const classIdRaw = Number(params.classId);
  const classId = Number.isFinite(classIdRaw) && classIdRaw > 0 ? classIdRaw : undefined;
  const [annual, months, byClass, attendance, lastPayments] = await Promise.all([
    getAnnualStats(year),
    getMonthlyIncomeForYear(year),
    getClassAnnualStats(year),
    getAnnualAttendance(year),
    listStudentLastPayments(),
  ]);
  const presentWeeks = attendance.reduce(
    (sum, row) => sum + row.present_weeks,
    0,
  );
  const unpaidFeeMonths = attendance.reduce(
    (sum, row) => sum + row.unpaid_months,
    0,
  );

  const averageMonthly =
    months.filter((m) => m.income > 0).length > 0
      ? Math.round(
          annual.total_income / months.filter((m) => m.income > 0).length,
        )
      : 0;
  const presentByClass = new Map<number, { name: string; days: number }>();
  for (const row of attendance) {
    const current = presentByClass.get(row.class_id) ?? { name: row.class_name, days: 0 };
    current.days += row.present_weeks;
    presentByClass.set(row.class_id, current);
  }
  const lastByClass = new Map<number, { name: string; rows: typeof lastPayments }>();
  for (const row of lastPayments) {
    const current = lastByClass.get(row.class_id) ?? { name: row.class_name, rows: [] };
    current.rows.push(row);
    lastByClass.set(row.class_id, current);
  }

  return (
    <div className="space-y-6">
      <section className="page-hero anim-fade-up">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Annual report</p>
            <h1
              className="mt-1 text-3xl font-semibold tracking-tight"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              Income for {year}
            </h1>
            <p className="mt-1 text-[var(--muted)]">
              Full-year fee collection across all ICT classes
            </p>
          </div>
          <Suspense fallback={<div className="field w-28 animate-pulse" />}>
            <YearPicker year={year} />
          </Suspense>
        </div>
      </section>

      <ClassRoster date={params.attended} embedded />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="anim-fade-up anim-delay-1">
          <StatCard
            label="Annual income"
            value={formatLKR(annual.total_income)}
            hint={`${annual.payment_count} payments`}
            tone="accent"
          />
        </div>
        <div className="anim-fade-up anim-delay-2">
          <StatCard
            label="Students paid"
            value={String(annual.students_paid)}
            hint="Unique students this year"
            tone="good"
          />
        </div>
        <div className="anim-fade-up anim-delay-3">
          <StatCard
            label="Best month"
            value={
              annual.best_month
                ? SHORT_MONTHS[annual.best_month - 1]
                : "—"
            }
            hint={
              annual.best_month
                ? formatLKR(annual.best_month_income)
                : "No payments yet"
            }
            tone="gold"
          />
        </div>
        <div className="anim-fade-up anim-delay-4">
          <StatCard
            label="Avg / active month"
            value={formatLKR(averageMonthly)}
            hint="Average of months with income"
            tone="coral"
          />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <StatCard
          label="Present days"
          value={String(presentWeeks)}
          hint="Each class day is counted, including several days in one week"
          tone="accent"
        />
        <StatCard
          label="Unpaid fee months"
          value={String(unpaidFeeMonths)}
          hint="From 4 present class days = 1 paying month"
          tone="warn"
        />
      </section>

      <section className="panel overflow-hidden anim-fade-up anim-delay-2">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="font-semibold">Monthly income</h2>
          <p className="text-sm text-[var(--muted)]">
            Collected fees by month in {year}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          {annual.total_income === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--muted)]">
              No payments recorded for {year} yet.
            </p>
          ) : (
            <IncomeChart months={months} />
          )}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="panel p-4 sm:p-5">
          <h2 className="font-semibold">Income by class</h2>
          <p className="mb-4 text-sm text-[var(--muted)]">Fees collected in {year}</p>
          <BarChart
            rows={byClass.map((row) => ({
              key: String(row.id),
              label: row.name,
              value: row.income,
            }))}
          />
        </div>
        <div className="panel p-4 sm:p-5">
          <h2 className="font-semibold">Present days by class</h2>
          <p className="mb-4 text-sm text-[var(--muted)]">Class days marked present in {year}</p>
          <BarChart
            rows={[...presentByClass.entries()].map(([id, row]) => ({
              key: String(id),
              label: row.name,
              value: row.days,
              hint: dayCountLabel(row.days),
            }))}
          />
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="font-semibold">Last payment by student</h2>
          <p className="text-sm text-[var(--muted)]">
            Each active student, grouped by class. The date is the latest fee recorded for that student.
          </p>
        </div>
        {lastByClass.size === 0 ? (
          <p className="px-4 py-8 text-sm text-[var(--muted)]">No active students yet.</p>
        ) : (
          <div className="space-y-6 p-4 sm:p-5">
            {[...lastByClass.entries()].map(([classId, group]) => (
              <div key={classId}>
                <h3 className="font-semibold">
                  <Link href={`/classes/${classId}`} className="hover:text-[var(--accent)]">
                    {group.name}
                  </Link>
                </h3>
                <ul className="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)]">
                  {group.rows.map((student) => (
                    <li key={student.id} className="flex flex-col gap-1 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <StudentName id={student.id} name={student.name} code={student.login_code} href={`/classes/${student.class_id}`} />
                      <span className="text-sm text-[var(--muted)]">
                        {student.last_paid_on
                          ? `Last payment ${formatClassDay(student.last_paid_on)}`
                          : "No payment yet"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <AttendanceReport
        year={year}
        view={view}
        classId={classId}
        attendance={attendance}
      />

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="panel overflow-hidden anim-fade-up anim-delay-3">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="font-semibold">Income by class</h2>
          </div>
          {byClass.length === 0 ? (
            <p className="px-4 py-8 text-sm text-[var(--muted)]">
              No classes yet.{" "}
              <Link href="/classes" className="text-[var(--accent)]">
                Add a class
              </Link>
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data stack">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Payments</th>
                    <th>Students</th>
                    <th>Income</th>
                  </tr>
                </thead>
                <tbody>
                  {byClass.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Class">
                        <Link
                          href={`/classes/${row.id}`}
                          className="font-medium hover:text-[var(--accent)]"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td data-label="Payments">{row.payment_count}</td>
                      <td data-label="Students">{row.students_paid}</td>
                      <td data-label="Income" className="font-medium text-[var(--accent-strong)]">
                        {formatLKR(row.income)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel overflow-hidden anim-fade-up anim-delay-4">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="font-semibold">Month breakdown</h2>
          </div>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Payments</th>
                  <th>Income</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month}>
                    <td data-label="Month">
                      <Link
                        href={`/?year=${year}&month=${m.month}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {monthLabel(year, m.month)}
                      </Link>
                    </td>
                    <td data-label="Payments">{m.payment_count}</td>
                    <td data-label="Income">{formatLKR(m.income)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
