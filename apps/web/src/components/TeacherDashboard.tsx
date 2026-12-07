import {
  currentPeriod,
  dayStatus,
  formatClassDate,
  formatLKR,
  formatLongDate,
  formatPeriod,
  type DayStatus,
} from "@ict/core";
import {
  clearPresent,
  createStudent,
  deleteStudent,
  markHoliday,
  markPaymentDue,
  markPaymentPaid,
  markPresent,
  openClassDay,
  recordPayment,
  removeHoliday,
  removePayment,
  updatePayment,
  updateStudent,
} from "@/lib/actions";
import type { TeacherClassData } from "@/lib/class-data";
import { PendingForm } from "@/components/PendingForm";
import { SignOutButton } from "@/components/SignOutButton";
import { StatCard } from "@/components/StatCard";

const statusLabel: Record<DayStatus, string> = {
  present: "Present",
  absent: "Absent",
  holiday: "Holiday",
  "not-opened": "Not opened",
  upcoming: "Upcoming",
};

const statusClass: Record<DayStatus, string> = {
  present: "badge-paid",
  absent: "badge-unpaid",
  holiday: "badge-weekly",
  "not-opened": "badge-inactive",
  upcoming: "badge-inactive",
};

function dayKind(
  classDays: TeacherClassData["classDays"],
  date: string,
): "class" | "holiday" | null {
  return classDays.find((day) => day.classDate === date)?.kind ?? null;
}

function presentIds(attendance: TeacherClassData["attendance"], date: string): Set<string> {
  return new Set(
    attendance.filter((mark) => mark.classDate === date).map((mark) => mark.studentId),
  );
}

export function TeacherDashboard({
  teacherName,
  data,
}: {
  teacherName: string;
  data: TeacherClassData;
}) {
  const { today, day, students, classDays, attendance, payments } = data;
  const todayKind = dayKind(classDays, today);
  const todayPresent = presentIds(attendance, today);
  let presentToday = 0;
  let absentToday = 0;
  for (const student of students) {
    const status = dayStatus({
      kind: todayKind,
      date: today,
      today,
      present: todayPresent.has(student.id),
    });
    if (status === "present") presentToday += 1;
    if (status === "absent") absentToday += 1;
  }

  const due = payments.filter((payment) => payment.status === "due");
  const paid = payments.filter((payment) => payment.status === "paid");
  const dueTotal = due.reduce((sum, payment) => sum + payment.amountLkr, 0);
  const holidays = classDays.filter((item) => item.kind === "holiday");
  const selectedKind = dayKind(classDays, day);
  const selectedPresent = presentIds(attendance, day);
  const selectedNote = classDays.find((item) => item.classDate === day)?.note;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="page-hero">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Teacher</p>
            <h1
              className="mt-2 text-3xl font-semibold tracking-tight"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              {teacherName}
            </h1>
            <p className="mt-1 text-[var(--muted)]">
              {formatLongDate(today)} · amounts in LKR
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn-ghost" href="/classroom" target="_blank" rel="noreferrer">
              Classroom screen
            </a>
            <SignOutButton />
          </div>
        </div>
      </header>

      <p className="text-sm text-[var(--muted)]">
        Open the classroom screen on the shared display. If this browser is
        signed in there, sign out on that screen before students use it.
      </p>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={String(students.length)} hint="Registered accounts" tone="accent" />
        <StatCard label="Present today" value={String(presentToday)} hint={formatClassDate(today)} tone="good" />
        <StatCard
          label="Absent today"
          value={String(absentToday)}
          hint={todayKind === "holiday" ? "Today is a holiday" : "Class days only"}
          tone="warn"
        />
        <StatCard label="Still due" value={formatLKR(dueTotal)} hint={`${due.length} unpaid · ${holidays.length} holidays`} tone="gold" />
      </section>

      <nav className="flex flex-wrap gap-2">
        <a className="btn-ghost" href="#attendance">Attendance</a>
        <a className="btn-ghost" href="#students">Students</a>
        <a className="btn-ghost" href="#holidays">Holidays</a>
        <a className="btn-ghost" href="#payments">Payments</a>
      </nav>

      <section id="attendance" className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
              Attendance
            </h2>
            <p className="text-sm text-[var(--muted)]">
              {selectedKind === "holiday"
                ? "This day is a holiday, so it is not an absence. Opening it as a class again leaves everyone absent until you mark them present."
                : selectedKind === "class"
                  ? "This day is a class. No present mark means absent."
                  : day === today
                    ? "Today is not opened yet. A check-in still records present."
                    : day > today
                      ? "This day has not happened yet."
                      : "This day was not opened, so it is not an absence."}
              {selectedNote ? ` Note: ${selectedNote}` : ""}
            </p>
          </div>
          <form action="/teacher" className="flex flex-wrap items-end gap-2">
            <label className="text-sm font-semibold">
              Day
              <input className="field mt-1" type="date" name="day" defaultValue={day} />
            </label>
            <button className="btn-ghost" type="submit">Show</button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedKind !== "class" ? (
            <PendingForm action={openClassDay} submitLabel="Open as class" showSuccess={false} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="classDate" value={day} />
            </PendingForm>
          ) : null}
          {selectedKind !== "holiday" ? (
            <PendingForm action={markHoliday} submitLabel="Mark holiday" tone="ghost" showSuccess={false} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="classDate" value={day} />
              <input className="field" name="note" placeholder="Optional note" maxLength={500} />
            </PendingForm>
          ) : (
            <PendingForm action={removeHoliday} submitLabel="Remove holiday" tone="ghost" showSuccess={false} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="classDate" value={day} />
            </PendingForm>
          )}
        </div>

        {students.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Add a student before taking attendance.</p>
        ) : (
          <div className="table-wrap">
            <table className="data min-w-[640px]">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Correction</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const status = dayStatus({
                    kind: selectedKind,
                    date: day,
                    today,
                    present: selectedPresent.has(student.id),
                  });
                  return (
                    <tr key={student.id}>
                      <td className="font-mono text-sm">{student.studentCode}</td>
                      <td>{student.displayName}</td>
                      <td>
                        <span className={`badge ${statusClass[status]}`}>{statusLabel[status]}</span>
                      </td>
                      <td>
                        {selectedKind === "holiday" ? (
                          <span className="text-sm text-[var(--muted)]">Holiday</span>
                        ) : status === "present" ? (
                          <PendingForm action={clearPresent} submitLabel="Clear" tone="ghost" showSuccess={false} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="studentId" value={student.id} />
                            <input type="hidden" name="classDate" value={day} />
                          </PendingForm>
                        ) : (
                          <PendingForm action={markPresent} submitLabel="Mark present" showSuccess={false} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="studentId" value={student.id} />
                            <input type="hidden" name="classDate" value={day} />
                          </PendingForm>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="students" className="panel space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
            Students
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Each student gets a login: student ID, display name, email, and password.
          </p>
        </div>
        <PendingForm action={createStudent} submitLabel="Add student">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Student ID
              <input className="field mt-1 uppercase" name="studentCode" required minLength={2} maxLength={32} autoComplete="off" />
            </label>
            <label className="text-sm font-semibold">
              Display name
              <input className="field mt-1" name="displayName" required minLength={2} maxLength={80} />
            </label>
            <label className="text-sm font-semibold">
              Email
              <input className="field mt-1" name="email" type="email" required autoComplete="off" />
            </label>
            <label className="text-sm font-semibold">
              Password
              <input className="field mt-1" name="password" type="password" required minLength={8} autoComplete="new-password" />
            </label>
          </div>
        </PendingForm>

        {students.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No students yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data min-w-[720px]">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="font-mono text-sm">{student.studentCode}</td>
                    <td>{student.displayName}</td>
                    <td>{student.email}</td>
                    <td>
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-[var(--accent-strong)]">
                          Edit
                        </summary>
                        <div className="mt-3 space-y-3">
                          <PendingForm action={updateStudent} submitLabel="Save" showSuccess>
                            <input type="hidden" name="studentId" value={student.id} />
                            <label className="block text-sm font-semibold">
                              Student ID
                              <input className="field mt-1 uppercase" name="studentCode" defaultValue={student.studentCode} required minLength={2} maxLength={32} />
                            </label>
                            <label className="block text-sm font-semibold">
                              Display name
                              <input className="field mt-1" name="displayName" defaultValue={student.displayName} required minLength={2} maxLength={80} />
                            </label>
                            <label className="block text-sm font-semibold">
                              New password
                              <input className="field mt-1" name="password" type="password" autoComplete="new-password" placeholder="Leave blank to keep" />
                            </label>
                          </PendingForm>
                          <PendingForm action={deleteStudent} submitLabel="Remove student" tone="danger" showSuccess={false}>
                            <input type="hidden" name="studentId" value={student.id} />
                            <label className="flex items-start gap-2 text-sm">
                              <input className="mt-1" type="checkbox" name="confirm" value="yes" required />
                              Remove this account, attendance, and payments
                            </label>
                          </PendingForm>
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="holidays" className="panel space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
            Holidays
          </h2>
          <p className="text-sm text-[var(--muted)]">
            A holiday is not an absence. Marking one clears present marks for that day.
          </p>
        </div>
        <PendingForm action={markHoliday} submitLabel="Mark holiday" className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-semibold">
            Date
            <input className="field mt-1" type="date" name="classDate" required defaultValue={today} />
          </label>
          <label className="text-sm font-semibold">
            Note
            <input className="field mt-1" name="note" maxLength={500} placeholder="Optional" />
          </label>
        </PendingForm>
        {holidays.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No holidays yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {holidays.map((holiday) => (
              <li key={holiday.classDate} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{formatClassDate(holiday.classDate)}</p>
                  {holiday.note ? <p className="text-sm text-[var(--muted)]">{holiday.note}</p> : null}
                </div>
                <PendingForm action={removeHoliday} submitLabel="Remove" tone="ghost" showSuccess={false} className="flex items-center gap-2">
                  <input type="hidden" name="classDate" value={holiday.classDate} />
                </PendingForm>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="payments" className="panel space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
            Payments
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Only you can record a fee or mark it paid. Students can see their own rows.
          </p>
        </div>
        {students.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Add a student before recording a payment.</p>
        ) : (
          <PendingForm action={recordPayment} submitLabel="Record payment">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Student
                <select className="field mt-1" name="studentId" required defaultValue="">
                  <option value="" disabled>
                    Choose
                  </option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.studentCode} · {student.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold">
                Month
                <input className="field mt-1" type="month" name="period" required defaultValue={currentPeriod()} />
              </label>
              <label className="text-sm font-semibold">
                Amount (LKR)
                <input className="field mt-1" name="amount" type="number" min={1} step={1} required inputMode="numeric" />
              </label>
              <label className="text-sm font-semibold">
                Status
                <select className="field mt-1" name="status" defaultValue="due">
                  <option value="due">Still due</option>
                  <option value="paid">Paid</option>
                </select>
              </label>
              <label className="text-sm font-semibold">
                Paid on
                <input className="field mt-1" type="date" name="paidOn" defaultValue={today} />
              </label>
              <label className="text-sm font-semibold">
                Note
                <input className="field mt-1" name="note" maxLength={500} placeholder="Optional" />
              </label>
            </div>
          </PendingForm>
        )}

        <PaymentList title="Still due" payments={due} today={today} due />
        <PaymentList title="Paid" payments={paid} today={today} due={false} />
      </section>
    </main>
  );
}

function PaymentList({
  title,
  payments,
  today,
  due,
}: {
  title: string;
  payments: TeacherClassData["payments"];
  today: string;
  due: boolean;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">{title}</h3>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">None.</p>
      ) : (
        <div className="table-wrap mt-2">
          <table className="data min-w-[760px]">
            <thead>
              <tr>
                <th>Student</th>
                <th>Month</th>
                <th>Amount</th>
                <th>Paid on</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>
                    <span className="font-mono text-xs">{payment.studentCode}</span>
                    <br />
                    {payment.studentName}
                  </td>
                  <td>{formatPeriod(payment.period)}</td>
                  <td>{formatLKR(payment.amountLkr)}</td>
                  <td>{payment.paidOn ? formatClassDate(payment.paidOn) : "—"}</td>
                  <td>{payment.note ?? "—"}</td>
                  <td className="space-y-2">
                    {due ? (
                      <PendingForm action={markPaymentPaid} submitLabel="Mark paid" showSuccess={false} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="paymentId" value={payment.id} />
                        <input className="field" type="date" name="paidOn" defaultValue={today} required />
                      </PendingForm>
                    ) : (
                      <PendingForm action={markPaymentDue} submitLabel="Mark due" tone="ghost" showSuccess={false} className="flex items-center gap-2">
                        <input type="hidden" name="paymentId" value={payment.id} />
                      </PendingForm>
                    )}
                    <details>
                      <summary className="cursor-pointer text-sm text-[var(--muted)]">Edit amount</summary>
                      <PendingForm action={updatePayment} submitLabel="Save" showSuccess={false} className="mt-2 space-y-2">
                        <input type="hidden" name="paymentId" value={payment.id} />
                        <input className="field" name="amount" type="number" min={1} step={1} defaultValue={payment.amountLkr} required />
                        <input className="field" name="note" defaultValue={payment.note ?? ""} maxLength={500} placeholder="Note" />
                      </PendingForm>
                    </details>
                    <PendingForm action={removePayment} submitLabel="Remove" tone="danger" showSuccess={false}>
                      <input type="hidden" name="paymentId" value={payment.id} />
                      <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" name="confirm" value="yes" required />
                        Remove this payment
                      </label>
                    </PendingForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
