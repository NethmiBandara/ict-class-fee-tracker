"use client";

import { useState, useTransition } from "react";
import { presentForDate, setAttendanceByDate } from "@/lib/class-actions";
import { StudentName } from "@/components/StudentName";

type StudentOption = {
  id: number;
  name: string;
  login_code?: string;
  attended: boolean;
};

export function PresentByDateForm({
  classId,
  defaultDate,
  students,
  disabled,
}: {
  classId: number;
  defaultDate: string;
  students: StudentOption[];
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState(defaultDate);
  const [selected, setSelected] = useState<number[]>(() =>
    students.filter((student) => student.attended).map((student) => student.id),
  );
  const [holiday, setHoliday] = useState(Boolean(disabled));
  const [loadingDate, setLoadingDate] = useState(false);
  const [error, setError] = useState("");
  const pageKey = `${defaultDate}|${disabled ? 1 : 0}|${students
    .map((student) => `${student.id}:${student.attended ? 1 : 0}`)
    .join(",")}`;
  const [seenPageKey, setSeenPageKey] = useState(pageKey);
  if (seenPageKey !== pageKey) {
    setSeenPageKey(pageKey);
    setDate(defaultDate);
    setSelected(students.filter((student) => student.attended).map((student) => student.id));
    setHoliday(Boolean(disabled));
  }

  async function goToDate(nextDate: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || nextDate === date) return;
    const previous = date;
    setDate(nextDate);
    setError("");
    setLoadingDate(true);
    const result = await presentForDate(classId, nextDate);
    setLoadingDate(false);
    if (!result.ok) {
      setDate(previous);
      setError(result.error);
      return;
    }
    setHoliday(result.holiday);
    setSelected(result.presentIds);
  }

  function toggle(id: number) {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  if (students.length === 0) return null;

  const locked = holiday || pending || loadingDate;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        if (selected.length === 0 && !confirm("Mark everyone absent on this class day?")) {
          return;
        }
        startTransition(async () => {
          const fd = new FormData();
          fd.set("class_id", String(classId));
          fd.set("attended_on", date);
          for (const id of selected) fd.append("student_id", String(id));
          const result = await setAttendanceByDate(fd);
          if (!result.ok) setError(result.error);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <label className="block text-sm">
          <span className="mb-1 block text-[var(--muted)]">Class date</span>
          <input
            type="date"
            name="attended_on"
            className="field"
            value={date}
            aria-busy={loadingDate}
            disabled={pending}
            onChange={(event) => {
              void goToDate(event.target.value);
            }}
            required
          />
          {loadingDate ? <span className="mt-1 block text-xs text-[var(--muted)]">Updating this date…</span> : null}
        </label>
        <div>
          <p className="mb-1 text-sm text-[var(--muted)]">Present students</p>
          {holiday ? (
            <p className="mb-2 rounded-lg bg-[var(--gold-soft)] px-3 py-2 text-sm text-[#7a5a00]">
              This date is a holiday. It will not count toward fees.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {students.map((student) => {
              const checked = selected.includes(student.id);
              return (
                <label
                  key={student.id}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                    checked
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                      : "border-[var(--line)] bg-white text-[var(--ink)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="student_id"
                    value={student.id}
                    className="accent-[var(--accent)]"
                    checked={checked}
                    disabled={locked}
                    onChange={() => toggle(student.id)}
                  />
                  <StudentName id={student.id} name={student.name} code={student.login_code} />
                </label>
              );
            })}
          </div>
        </div>
      </div>
      {error ? <p className="text-sm text-[var(--coral)]">{error}</p> : null}
      <button type="submit" className="btn-primary" disabled={locked}>
        {pending ? "Saving…" : "Save present students"}
      </button>
    </form>
  );
}
