import { Suspense } from "react";
import Link from "next/link";
import { todayInColombo } from "@ict/core";
import { AttendanceToggle } from "@/components/AttendanceToggle";
import { RosterDate } from "@/components/RosterDate";
import { StudentEditor } from "@/components/StudentEditor";
import { StudentForm } from "@/components/StudentForm";
import { StudentName } from "@/components/StudentName";
import { billingPeriodLabel, formatClassDay, getISOWeekParts } from "@/lib/format";
import { getClassDayHoliday, listClasses, listStudentsByClass } from "@/lib/queries";

export async function ClassRoster({
  date,
  paramName = "attended",
  embedded = false,
}: {
  date?: string;
  paramName?: string;
  embedded?: boolean;
}) {
  const attendedOn = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayInColombo();
  const parts = getISOWeekParts(new Date(`${attendedOn}T00:00:00`));
  const classes = (await listClasses()).filter((cls) => cls.active === 1);
  const classChoices = classes.map((cls) => ({ id: cls.id, name: cls.name }));
  const groups = await Promise.all(
    classes.map(async (cls) => ({
      cls,
      holiday: await getClassDayHoliday(cls.id, attendedOn),
      students: await listStudentsByClass(cls.id, parts.year, parts.month, parts.week, attendedOn),
    })),
  );

  return (
    <section className={embedded ? "space-y-4" : "mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6"}>
      <div className="page-hero flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Teacher</p>
          <h2
            className="mt-1 text-3xl font-semibold tracking-tight"
            style={{ fontFamily: "var(--font-display), serif" }}
          >
            Students by class
          </h2>
          <p className="mt-1 text-[var(--muted)]">
            {formatClassDay(attendedOn)}. Open a class for fees. Edit a student in that class, or
            mark present when check-in was missed.
          </p>
        </div>
        <Suspense fallback={null}>
          <RosterDate name={paramName} value={attendedOn} />
        </Suspense>
      </div>

      {groups.length === 0 ? (
        <p className="panel px-4 py-8 text-sm text-[var(--muted)]">
          No classes yet. Add one on the Classes screen.
        </p>
      ) : (
        groups.map(({ cls, students, holiday }) => {
          const present = students.filter((student) => student.active === 1 && student.attended === 1).length;
          return (
            <article key={cls.id} id={`class-${cls.id}`} className="panel space-y-4 p-4 sm:p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="text-xl font-semibold">
                    <Link href={`/classes/${cls.id}`} className="hover:text-[var(--accent)]">
                      {cls.name}
                    </Link>
                  </h3>
                  <p className="text-sm text-[var(--muted)]">
                    {billingPeriodLabel(cls.billing_period)} · {students.length} students · {present}{" "}
                    present
                  </p>
                </div>
                <Link href={`/classes/${cls.id}`} className="btn-ghost">
                  Open class
                </Link>
              </div>

              <StudentForm classId={cls.id} />

              {students.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No students in this class yet.</p>
              ) : (
                <>
                  <div className="mobile-card-list">
                    {students.map((student) => (
                      <article key={student.id} className={`mobile-card ${student.active === 1 ? "" : "opacity-60"}`}>
                        <StudentName id={student.id} name={student.name} code={student.login_code} />
                        <p className="mt-1 text-xs text-[var(--muted)]">{student.phone || "No phone"}</p>
                        <div className="mt-3">
                          {student.active === 1 ? (
                            <AttendanceToggle
                              studentId={student.id}
                              studentName={student.name}
                              classId={cls.id}
                              year={parts.year}
                              week={parts.week}
                              attendedOn={attendedOn}
                              attended={Boolean(student.attended)}
                              disabled={Boolean(holiday)}
                            />
                          ) : (
                            <span className="badge badge-inactive">Inactive</span>
                          )}
                        </div>
                        <StudentEditor student={student} classes={classChoices} />
                      </article>
                    ))}
                  </div>
                  <div className="desktop-table table-wrap">
                    <table className="data">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>This day</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((student) => (
                          <tr key={student.id} className={student.active === 1 ? "" : "opacity-60"}>
                            <td>
                              <StudentName id={student.id} name={student.name} code={student.login_code} />
                              <p className="mt-1 text-xs text-[var(--muted)]">{student.phone || "No phone"}</p>
                            </td>
                            <td>
                              {student.active === 1 ? (
                                <AttendanceToggle
                                  studentId={student.id}
                                  studentName={student.name}
                                  classId={cls.id}
                                  year={parts.year}
                                  week={parts.week}
                                  attendedOn={attendedOn}
                                  attended={Boolean(student.attended)}
                                  disabled={Boolean(holiday)}
                                />
                              ) : (
                                <span className="badge badge-inactive">Inactive</span>
                              )}
                            </td>
                            <td>
                              <StudentEditor student={student} classes={classChoices} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
