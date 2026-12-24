import {
  canonicalStudentNumber,
  isIsoDate,
  matchStoredStudentNumber,
  rosterStudentId,
  todayInColombo,
  type ClassDayKind,
} from "@ict/core";
import { createServiceClient } from "@ict/core/server";
import { friendlyDbError } from "@/lib/errors";
import { getStudentBilling } from "@/lib/class-billing";
import {
  holidayClassDays,
  mergePresentDates,
  parsePhoneNumbers,
  attachMissingPresentDates,
  attachFeeMonthDays,
  groupCardsByCalendarMonth,
  monthCardsFromCalendar,
  paymentCardsFromSlots,
  uniquePaymentRows,
  type LegacyHolidayRow,
  type StudentPaymentCard,
} from "@/lib/student-record";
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

export type StudentPayment = {
  id: number;
  period: string;
  amountLkr: number;
  status: "due" | "paid";
  paidOn: string | null;
  note: string | null;
};

export type PaymentRow = StudentPayment & {
  studentId: string;
  studentName: string;
  studentCode: string;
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

function readStudentPayments(value: unknown): Array<StudentPayment & { studentId: string | null }> {
  return rows(value).flatMap((row) => {
    const id = typeof row.id === "number" ? row.id : Number(row.id);
    const period = text(row.period);
    const amountLkr = typeof row.amount_lkr === "number" ? row.amount_lkr : Number(row.amount_lkr);
    const status = row.status === "paid" || row.status === "due" ? row.status : null;
    if (!Number.isInteger(id) || !period || !status || !Number.isFinite(amountLkr)) return [];
    return [
      {
        id,
        studentId: text(row.student_id),
        period,
        amountLkr,
        status,
        paidOn: text(row.paid_on),
        note: text(row.note),
      },
    ];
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
  const payments = readStudentPayments(paymentsRes.data).flatMap((payment): PaymentRow[] => {
    if (!payment.studentId) return [];
    const student = byId.get(payment.studentId);
    return [
      {
        ...payment,
        studentId: payment.studentId,
        studentName: student?.displayName ?? "Student",
        studentCode: student?.studentCode ?? "",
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

function readPresentDates(value: unknown): string[] {
  return rows(value).flatMap((row) => {
    const classDate = text(row.class_date);
    return classDate ? [classDate] : [];
  });
}

export async function loadAttendanceByNumber(studentCode: string): Promise<
  | {
      ok: true;
      displayName: string;
      studentCode: string;
      phones: string[];
      school: string | null;
      classDays: ClassDayRow[];
      presentDates: string[];
      payments: StudentPaymentCard[];
    }
  | { ok: false; error: string }
> {
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const profiles = await service
    .from("profiles")
    .select("id, display_name, student_code")
    .eq("role", "student");
  if (profiles.error) {
    return { ok: false, error: friendlyDbError(profiles.error.message, "Attendance could not be loaded.") };
  }
  const stored = matchStoredStudentNumber(
    studentCode,
    (profiles.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  const profile = (profiles.data ?? []).find((row) => row.student_code === stored);
  if (!profile) {
    return { ok: false, error: "That student number is not in this class." };
  }

  return loadCurrentStudentRecord(service, {
    profileId: profile.id,
    displayName: profile.display_name,
    studentCode: profile.student_code,
  });
}

async function loadCurrentStudentRecord(
  service: NonNullable<ReturnType<typeof createServiceClient>>,
  profile: { profileId: string; displayName: string; studentCode: string },
): Promise<
  | {
      ok: true;
      displayName: string;
      studentCode: string;
      phones: string[];
      school: string | null;
      classDays: ClassDayRow[];
      presentDates: string[];
      payments: StudentPaymentCard[];
    }
  | { ok: false; error: string }
> {
  const [studentsRes, codesRes] = await Promise.all([
    service.from("students").select("id"),
    service.from("profiles").select("student_code").eq("role", "student"),
  ]);
  if (studentsRes.error || codesRes.error) {
    return {
      ok: false,
      error: friendlyDbError(
        studentsRes.error?.message || codesRes.error?.message || "",
        "Attendance could not be loaded.",
      ),
    };
  }
  const studentId = rosterStudentId(
    profile.studentCode,
    rows(studentsRes.data).flatMap((row) => {
      const id = Number(row.id);
      return Number.isInteger(id) && id > 0 ? [id] : [];
    }),
    (codesRes.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  const checkIns = await service
    .from("tuition_attendance")
    .select("class_date, source")
    .eq("student_id", profile.profileId)
    .in("source", ["classroom", "checkin"]);
  if (checkIns.error) {
    return { ok: false, error: friendlyDbError(checkIns.error.message, "Attendance could not be loaded.") };
  }
  const checkInDates = readPresentDates(checkIns.data);

  if (!studentId) {
    return loadTuitionFallback(service, profile, checkInDates);
  }

  const student = await loadStudentProfile(service, studentId);
  if (student.error) {
    return { ok: false, error: friendlyDbError(student.error, "Attendance could not be loaded.") };
  }
  if (!student.data) {
    return loadTuitionFallback(service, profile, checkInDates);
  }

  const [attendanceRes, holidaysRes, billing, classRes] = await Promise.all([
    service
      .from("attendance")
      .select("attended_on, attended")
      .eq("student_id", studentId)
      .eq("attended", 1),
    service
      .from("class_holidays")
      .select("year, week, holiday_on, note")
      .eq("class_id", student.data.class_id),
    getStudentBilling(studentId),
    service.from("classes").select("billing_period, monthly_fee").eq("id", student.data.class_id).maybeSingle(),
  ]);
  const error = attendanceRes.error || holidaysRes.error || classRes.error;
  if (error) {
    return { ok: false, error: friendlyDbError(error.message, "Attendance could not be loaded.") };
  }

  const teacherDates = rows(attendanceRes.data).flatMap((row) => {
    const attendedOn = text(row.attended_on);
    return attendedOn ? [attendedOn] : [];
  });
  const billingPeriod =
    classRes.data?.billing_period === "weekly" || classRes.data?.billing_period === "daily"
      ? classRes.data.billing_period
      : "monthly";
  const monthlyFee = Number(classRes.data?.monthly_fee) || 0;
  const presentDates = mergePresentDates(teacherDates, checkInDates);

  return {
    ok: true,
    displayName: student.data.name || profile.displayName,
    studentCode: canonicalStudentNumber(profile.studentCode) || profile.studentCode,
    phones: student.data.phones,
    school: student.data.school,
    classDays: holidayClassDays(
      rows(holidaysRes.data).map(
        (row): LegacyHolidayRow => ({
          year: Number(row.year),
          week: Number(row.week),
          holiday_on: text(row.holiday_on),
          note: text(row.note),
        }),
      ),
    ),
    presentDates,
    payments: (() => {
      const cards = attachMissingPresentDates(
        paymentCardsFromSlots(billing.slots, billingPeriod, monthlyFee),
        presentDates,
        billingPeriod,
        monthlyFee,
      );
      if (billingPeriod !== "weekly") return cards;
      const months = groupCardsByCalendarMonth(cards, monthlyFee);
      return months.some((card) => card.payments.length > 1)
        ? attachFeeMonthDays(months, presentDates)
        : months;
    })(),
  };
}

async function loadStudentProfile(
  service: NonNullable<ReturnType<typeof createServiceClient>>,
  studentId: number,
): Promise<{
  data: { name: string; class_id: number; phones: string[]; school: string | null } | null;
  error: string | null;
}> {
  const withSchool = await service
    .from("students")
    .select("id, name, class_id, phone, school")
    .eq("id", studentId)
    .maybeSingle();
  const missingSchool = Boolean(withSchool.error && /school|schema cache|column/i.test(withSchool.error.message));
  const student = missingSchool
    ? await service.from("students").select("id, name, class_id, phone").eq("id", studentId).maybeSingle()
    : withSchool;
  if (student.error) return { data: null, error: student.error.message };
  if (!student.data) return { data: null, error: null };
  const row = student.data as {
    name?: unknown;
    class_id?: unknown;
    phone?: unknown;
    school?: unknown;
  };
  return {
    data: {
      name: text(row.name) || "",
      class_id: Number(row.class_id),
      phones: parsePhoneNumbers(text(row.phone) || ""),
      school: text(row.school),
    },
    error: null,
  };
}

async function loadTuitionFallback(
  service: NonNullable<ReturnType<typeof createServiceClient>>,
  profile: { profileId: string; displayName: string; studentCode: string },
  checkInDates: string[],
): Promise<
  | {
      ok: true;
      displayName: string;
      studentCode: string;
      phones: string[];
      school: string | null;
      classDays: ClassDayRow[];
      presentDates: string[];
      payments: StudentPaymentCard[];
    }
  | { ok: false; error: string }
> {
  const [daysRes, attendanceRes, paymentsRes] = await Promise.all([
    service.from("class_days").select("class_date, kind, note").order("class_date", { ascending: false }),
    service.from("tuition_attendance").select("class_date").eq("student_id", profile.profileId),
    service
      .from("tuition_payments")
      .select("id, period, amount_lkr, status, paid_on, note")
      .eq("student_id", profile.profileId)
      .order("period", { ascending: false }),
  ]);
  const error = daysRes.error || attendanceRes.error || paymentsRes.error;
  if (error) return { ok: false, error: friendlyDbError(error.message, "Attendance could not be loaded.") };

  const presentDates = mergePresentDates(readPresentDates(attendanceRes.data), checkInDates);
  const payments = monthCardsFromCalendar(
    presentDates,
    uniquePaymentRows(
      readStudentPayments(paymentsRes.data).flatMap((payment) => {
        const [year, month] = payment.period.split("-").map(Number);
        if (!year || !month) return [];
        return [
          {
            id: payment.id,
            year,
            month,
            week: 0,
            slot: payment.id,
            amount: payment.amountLkr,
            paid_on: payment.paidOn,
            status: payment.status,
          },
        ];
      }),
    ).map((payment) => ({
      id: payment.id,
      slot: payment.slot,
      year: payment.year,
      month: payment.month,
      amountLkr: payment.amount,
      status: payment.status,
      paidOn: payment.paid_on,
      dates: presentDates.filter((date) => date.startsWith(`${payment.year}-${String(payment.month).padStart(2, "0")}-`)),
      billingPeriod: "weekly" as const,
      payments: [{
        id: payment.id,
        slot: payment.slot,
        amountLkr: payment.amount,
        status: payment.status,
        paidOn: payment.paid_on,
        dates: presentDates.filter((date) => date.startsWith(`${payment.year}-${String(payment.month).padStart(2, "0")}-`)),
      }],
    })),
    0,
  );

  return {
    ok: true,
    displayName: profile.displayName,
    studentCode: canonicalStudentNumber(profile.studentCode) || profile.studentCode,
    phones: [],
    school: null,
    classDays: readDays(daysRes.data),
    presentDates,
    payments,
  };
}

export async function loadOwnRecord(studentId: string): Promise<
  | {
      ok: true;
      displayName: string;
      studentCode: string;
      phones: string[];
      school: string | null;
      classDays: ClassDayRow[];
      presentDates: string[];
      payments: StudentPaymentCard[];
    }
  | { ok: false; error: string }
> {
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const profile = await service
    .from("profiles")
    .select("id, display_name, student_code")
    .eq("id", studentId)
    .maybeSingle();
  if (profile.error || !profile.data?.student_code) {
    return { ok: false, error: "Your record could not be loaded." };
  }

  return loadCurrentStudentRecord(service, {
    profileId: profile.data.id,
    displayName: profile.data.display_name,
    studentCode: profile.data.student_code,
  });
}
