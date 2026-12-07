export type ClassDayKind = "class" | "holiday";

export type ClassDayMark = {
  classDate: string;
  kind: ClassDayKind;
};

export type AttendanceTally = {
  presentDates: string[];
  absentDates: string[];
  holidayDates: string[];
};

export type DayStatus =
  | "present"
  | "absent"
  | "holiday"
  | "not-opened"
  | "upcoming";

function recentFirst(dates: Iterable<string>): string[] {
  return [...dates].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

/**
 * Absent = a class day on or before today with no present mark.
 * Holidays are never absences. A day the teacher has not opened is not a class day.
 */
export function tallyAttendance(
  classDays: ClassDayMark[],
  presentDates: Iterable<string>,
  today: string,
): AttendanceTally {
  const present = new Set(presentDates);
  const holidayDates = classDays
    .filter((day) => day.kind === "holiday")
    .map((day) => day.classDate);
  const holidays = new Set(holidayDates);
  const absentDates = classDays
    .filter(
      (day) =>
        day.kind === "class" && day.classDate <= today && !present.has(day.classDate),
    )
    .map((day) => day.classDate);

  return {
    presentDates: recentFirst([...present].filter((date) => !holidays.has(date))),
    absentDates: recentFirst(absentDates),
    holidayDates: recentFirst(holidays),
  };
}

export function dayStatus(input: {
  kind: ClassDayKind | null;
  date: string;
  today: string;
  present: boolean;
}): DayStatus {
  if (input.kind === "holiday") return "holiday";
  if (input.present) return "present";
  if (input.date > input.today) {
    return input.kind === "class" ? "upcoming" : "not-opened";
  }
  if (input.kind === "class") return "absent";
  return "not-opened";
}
