import {
  isIsoDate,
  todayInColombo,
  type ClassDayKind,
} from "@ict/core";
import { createServiceClient } from "@ict/core/server";
import { friendlyDbError } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase";

export type StudentRow = {
  id: string;
  displayName: string;
  studentCode: string;
  email: string;
};

export type ClassDayRow = {
  classDate: string;
  kind: ClassDayKind;
  note: string | null;
};

export type AttendanceMark = {
  studentId: string;
  classDate: string;
};

export type PaymentRow = {
  id: number;
  studentId: string;
  studentName: string;
  studentCode: string;
  period: string;
  amountLkr: number;
  status: "due" | "paid";
  paidOn: string | null;
  note: string | null;
};

export type TeacherClassData = {
  today: string;
  day: string;
  students: StudentRow[];
  classDays: ClassDayRow[];
  attendance: AttendanceMark[];
  payments: PaymentRow[];
};

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object");
}

function readStudents(value: unknown): StudentRow[] {
  return rows(value).flatMap((row) => {
    const id = text(row.id);
    const displayName = text(row.display_name);
    const studentCode = text(row.student_code);
    const email = text(row.email);
    if (!id || !displayName || !studentCode || !email) return [];
    return [{ id, displayName, studentCode, email }];
  });
}

function readDays(value: unknown): ClassDayRow[] {
  return rows(value).flatMap((row) => {
    const classDate = text(row.class_date);
    const kind = row.kind === "class" || row.kind === "holiday" ? row.kind : null;
    if (!classDate || !kind) return [];
    return [{ classDate, kind, note: text(row.note) }];
  });
}

function readAttendance(value: unknown): AttendanceMark[] {
  return rows(value).flatMap((row) => {
    const studentId = text(row.student_id);
    const classDate = text(row.class_date);
    if (!studentId || !classDate) return [];
    return [{ studentId, classDate }];
  });
}

export async function loadTeacherClass(requestedDay: string | undefined): Promise<
  { ok: true; data: TeacherClassData } | { ok: false; error: string }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const today = todayInColombo();
  const day = requestedDay && isIsoDate(requestedDay) ? requestedDay : today;
  const dates = day === today ? [today] : [today, day];

  const [studentsRes, daysRes, attendanceRes, paymentsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, student_code, email")
      .eq("role", "student")
      .order("display_name"),
    supabase.from("class_days").select("class_date, kind, note").order("class_date", { ascending: false }),
    supabase.from("tuition_attendance").select("student_id, class_date").in("class_date", dates),
    supabase
      .from("tuition_payments")
      .select("id, student_id, period, amount_lkr, status, paid_on, note")
      .order("period", { ascending: false }),
  ]);

  const error = studentsRes.error || daysRes.error || attendanceRes.error || paymentsRes.error;
  if (error) {
    return { ok: false, error: friendlyDbError(error.message, "The class could not be loaded.") };
  }

  const students = readStudents(studentsRes.data);
  const byId = new Map(students.map((student) => [student.id, student]));
  const payments = rows(paymentsRes.data).flatMap((row): PaymentRow[] => {
    const id = typeof row.id === "number" ? row.id : Number(row.id);
    const studentId = text(row.student_id);
    const period = text(row.period);
    const amountLkr = typeof row.amount_lkr === "number" ? row.amount_lkr : Number(row.amount_lkr);
    const status = row.status === "paid" || row.status === "due" ? row.status : null;
    if (!Number.isInteger(id) || !studentId || !period || !status || !Number.isFinite(amountLkr)) {
      return [];
    }
    const student = byId.get(studentId);
    return [
      {
        id,
        studentId,
        studentName: student?.displayName ?? "Student",
        studentCode: student?.studentCode ?? "",
        period,
        amountLkr,
        status,
        paidOn: text(row.paid_on),
        note: text(row.note),
      },
    ];
  });

  return {
    ok: true,
    data: {
      today,
      day,
      students,
      classDays: readDays(daysRes.data),
      attendance: readAttendance(attendanceRes.data),
      payments,
    },
  };
}

export async function loadAttendanceByNumber(studentCode: string): Promise<
  | {
      ok: true;
      displayName: string;
      studentCode: string;
      classDays: ClassDayRow[];
      presentDates: string[];
    }
  | { ok: false; error: string }
> {
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const profile = await service
    .from("profiles")
    .select("id, display_name, student_code")
    .eq("role", "student")
    .eq("student_code", studentCode)
    .maybeSingle();
  if (profile.error || !profile.data) {
    return { ok: false, error: "That student number is not in this class." };
  }

  const [daysRes, attendanceRes] = await Promise.all([
    service.from("class_days").select("class_date, kind, note").order("class_date", { ascending: false }),
    service.from("tuition_attendance").select("class_date").eq("student_id", profile.data.id),
  ]);
  const error = daysRes.error || attendanceRes.error;
  if (error) return { ok: false, error: friendlyDbError(error.message, "Attendance could not be loaded.") };

  return {
    ok: true,
    displayName: profile.data.display_name,
    studentCode: profile.data.student_code,
    classDays: readDays(daysRes.data),
    presentDates: rows(attendanceRes.data).flatMap((row) => {
      const classDate = text(row.class_date);
      return classDate ? [classDate] : [];
    }),
  };
}

export async function loadOwnRecord(studentId: string): Promise<
  | {
      ok: true;
      classDays: ClassDayRow[];
      presentDates: string[];
      payments: Omit<PaymentRow, "studentId" | "studentName" | "studentCode">[];
    }
  | { ok: false; error: string }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const [daysRes, attendanceRes, paymentsRes] = await Promise.all([
    supabase.from("class_days").select("class_date, kind, note").order("class_date", { ascending: false }),
    supabase.from("tuition_attendance").select("class_date").eq("student_id", studentId),
    supabase
      .from("tuition_payments")
      .select("id, period, amount_lkr, status, paid_on, note")
      .eq("student_id", studentId)
      .order("period", { ascending: false }),
  ]);

  const error = daysRes.error || attendanceRes.error || paymentsRes.error;
  if (error) {
    return { ok: false, error: friendlyDbError(error.message, "Your record could not be loaded.") };
  }

  const payments = rows(paymentsRes.data).flatMap((row): Omit<PaymentRow, "studentId" | "studentName" | "studentCode">[] => {
    const id = typeof row.id === "number" ? row.id : Number(row.id);
    const period = text(row.period);
    const amountLkr = typeof row.amount_lkr === "number" ? row.amount_lkr : Number(row.amount_lkr);
    const status = row.status === "paid" || row.status === "due" ? row.status : null;
    if (!Number.isInteger(id) || !period || !status || !Number.isFinite(amountLkr)) return [];
    return [
      {
        id,
        period,
        amountLkr,
        status,
        paidOn: text(row.paid_on),
        note: text(row.note),
      },
    ];
  });

  return {
    ok: true,
    classDays: readDays(daysRes.data),
    presentDates: rows(attendanceRes.data).flatMap((row) => {
      const classDate = text(row.class_date);
      return classDate ? [classDate] : [];
    }),
    payments,
  };
}
