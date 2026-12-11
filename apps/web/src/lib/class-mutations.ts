import { createServiceClient } from "@ict/core/server";
import {
  classIsActive,
  classStoredName,
  sqlAll,
  sqlGet,
  type BillingPeriod,
} from "./class-db";
import {
  dailyPaymentSlot,
  dailySlotToDate,
  defaultAttendedOn,
  getISOWeekParts,
} from "./format";

export type ActionResult =
  | { ok: true; id?: number }
  | { ok: false; error: string };

type PaymentPeriod = { year: number; month: number; slot: number; week: number };

function service() {
  const client = createServiceClient();
  if (!client) throw new Error("Supabase is not configured.");
  return client;
}

function fail(error: unknown, fallback: string): ActionResult {
  const message = error instanceof Error ? error.message : "";
  if (/duplicate|unique|already exists/i.test(message)) {
    return { ok: false, error: fallback };
  }
  return { ok: false, error: message && message.length < 180 ? message : fallback };
}

function parseStudentNames(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((name) => String(name).trim()).filter(Boolean);
  }
  return String(raw || "")
    .split(/[\n,]+/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function parseBillingPeriod(raw: unknown): BillingPeriod {
  if (raw === "weekly" || raw === "daily") return raw;
  return "monthly";
}

function parseISODate(raw: unknown): string | null {
  const value = String(raw || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function dailyPeriod(classDate: string): PaymentPeriod {
  const [year, month] = classDate.split("-").map(Number);
  return { year, month, week: 0, slot: dailyPaymentSlot(classDate) };
}

function dailyPeriodsFrom(periods: PaymentPeriod[], classDate: string | null): PaymentPeriod[] {
  const dates = new Set<string>();
  for (const period of periods) {
    const date = dailySlotToDate(period.slot);
    if (date) dates.add(date);
  }
  if (dates.size === 0 && classDate) dates.add(classDate);
  return [...dates].map((date) => dailyPeriod(date));
}

function parsePeriods(input: {
  year?: unknown;
  month?: unknown;
  week?: unknown;
  slot?: unknown;
  periods?: unknown;
}): PaymentPeriod[] {
  if (Array.isArray(input.periods)) {
    return input.periods
      .map((raw) => {
        const row = raw as Record<string, unknown>;
        return {
          year: Number(row.year),
          month: Number(row.month),
          slot: Number(row.slot || 0),
          week: Number(row.week || 0),
        };
      })
      .filter(
        (row) =>
          Number.isFinite(row.year) &&
          row.year >= 2000 &&
          Number.isFinite(row.month) &&
          row.month >= 1 &&
          row.month <= 12,
      );
  }

  const year = Number(input.year);
  const month = Number(input.month);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return [];
  return [
    {
      year,
      month,
      slot: Number(input.slot || 0),
      week: Number(input.week || 0),
    },
  ];
}

export async function createClass(input: {
  name?: unknown;
  monthly_fee?: unknown;
  billing_period?: unknown;
  students?: unknown;
}): Promise<ActionResult> {
  const name = String(input.name || "").trim();
  const monthlyFee = Number(input.monthly_fee || 0);
  const billingPeriod = parseBillingPeriod(input.billing_period);
  const studentNames = parseStudentNames(input.students);

  if (!name) return { ok: false, error: "Class name is required." };
  if (!Number.isFinite(monthlyFee) || monthlyFee < 0) {
    return { ok: false, error: "Fee must be a valid amount." };
  }

  try {
    const { data, error } = await service()
      .from("classes")
      .insert({
        name,
        monthly_fee: Math.round(monthlyFee),
        billing_period: billingPeriod,
      })
      .select("id")
      .single();
    if (error) return fail(new Error(error.message), "A class with this name already exists.");
    const classId = Number(data.id);

    for (const studentName of studentNames) {
      const inserted = await service()
        .from("students")
        .insert({ class_id: classId, name: studentName, phone: null, active: 1 });
      if (inserted.error) return fail(new Error(inserted.error.message), "Could not add a student.");
    }

    return { ok: true, id: classId };
  } catch (error) {
    return fail(error, "A class with this name already exists.");
  }
}

export async function updateClass(input: {
  id?: unknown;
  name?: unknown;
  monthly_fee?: unknown;
  billing_period?: unknown;
}): Promise<ActionResult> {
  const id = Number(input.id);
  const name = String(input.name || "").trim();
  const monthlyFee = Number(input.monthly_fee || 0);
  const billingPeriod = parseBillingPeriod(input.billing_period);

  if (!id || !name) return { ok: false, error: "Invalid class details." };
  if (!Number.isFinite(monthlyFee) || monthlyFee < 0) {
    return { ok: false, error: "Fee must be a valid amount." };
  }

  const existing = await service().from("classes").select("name").eq("id", id).maybeSingle();
  if (existing.error) return fail(new Error(existing.error.message), "Could not update class (name may be taken).");
  const storedName = classStoredName(name, classIsActive(String(existing.data?.name || "")));

  const { error } = await service()
    .from("classes")
    .update({
      name: storedName,
      monthly_fee: Math.round(monthlyFee),
      billing_period: billingPeriod,
    })
    .eq("id", id);
  if (error) return fail(new Error(error.message), "Could not update class (name may be taken).");
  return { ok: true, id };
}

export async function setClassActive(input: {
  id?: unknown;
  active?: unknown;
}): Promise<ActionResult> {
  const id = Number(input.id);
  const active = input.active === true || input.active === 1 || input.active === "1";
  if (!id) return { ok: false, error: "Invalid class." };

  const existing = await service().from("classes").select("name").eq("id", id).maybeSingle();
  if (existing.error || !existing.data) {
    return { ok: false, error: "Class not found." };
  }
  const { error } = await service()
    .from("classes")
    .update({ name: classStoredName(String(existing.data.name), active) })
    .eq("id", id);
  if (error) return fail(new Error(error.message), "Could not update this class.");
  return { ok: true, id };
}

export async function presentForDate(
  classId: number,
  attendedOn: string,
): Promise<
  | { ok: true; presentIds: number[]; holiday: boolean }
  | { ok: false; error: string }
> {
  if (!classId || !parseISODate(attendedOn)) {
    return { ok: false, error: "Pick the class date." };
  }
  const rows = await sqlAll<{ id: number }>(
    `SELECT s.id
     FROM students s
     JOIN attendance a ON a.student_id = s.id
     WHERE s.class_id = ? AND s.active = 1 AND a.attended = 1 AND a.attended_on = ?`,
    [classId, attendedOn],
  );
  return {
    ok: true,
    presentIds: rows.map((row) => row.id),
    holiday: await isHolidayDate(classId, attendedOn),
  };
}

export async function deleteClass(idRaw: unknown): Promise<ActionResult> {
  const id = Number(idRaw);
  if (!id) return { ok: false, error: "Invalid class." };

  const related = await sqlGet<{ students: number; attendance: number; payments: number }>(
    `SELECT
       (SELECT COUNT(*) FROM students WHERE class_id = ?) AS students,
       (SELECT COUNT(*) FROM attendance a JOIN students s ON s.id = a.student_id WHERE s.class_id = ?) AS attendance,
       (SELECT COUNT(*) FROM payments p JOIN students s ON s.id = p.student_id WHERE s.class_id = ?) AS payments`,
    [id, id, id],
  );
  if ((related?.students ?? 0) > 0 || (related?.attendance ?? 0) > 0 || (related?.payments ?? 0) > 0) {
    return {
      ok: false,
      error:
        "This class still has students, attendance, or payments, so nothing was deleted. Mark students inactive instead.",
    };
  }

  const { error } = await service().from("classes").delete().eq("id", id);
  if (error) return fail(new Error(error.message), "Could not delete the class.");
  return { ok: true };
}

export async function createStudent(input: {
  class_id?: unknown;
  name?: unknown;
  phone?: unknown;
}): Promise<ActionResult> {
  const classId = Number(input.class_id);
  const names = parseStudentNames(input.name);
  const phone = String(input.phone || "").trim() || null;

  if (!classId || names.length === 0) {
    return { ok: false, error: "Student name and class are required." };
  }

  for (const name of names) {
    const { error } = await service()
      .from("students")
      .insert({ class_id: classId, name, phone, active: 1 });
    if (error) return fail(new Error(error.message), "Could not add the student.");
  }

  return { ok: true };
}

export async function updateStudent(input: {
  id?: unknown;
  class_id?: unknown;
  name?: unknown;
  phone?: unknown;
  active?: unknown;
}): Promise<ActionResult> {
  const id = Number(input.id);
  const name = String(input.name || "").trim();
  const phone = String(input.phone || "").trim() || null;
  const active = input.active === "1" || input.active === 1 || input.active === true ? 1 : 0;
  const classId = Number(input.class_id);

  if (!id || !name) return { ok: false, error: "Invalid student details." };

  const changes: { name: string; phone: string | null; active: number; class_id?: number } = {
    name,
    phone,
    active,
  };
  if (Number.isFinite(classId) && classId > 0) changes.class_id = classId;

  const { error } = await service().from("students").update(changes).eq("id", id);
  if (error) return fail(new Error(error.message), "Could not update the student.");
  return { ok: true };
}

export async function deleteStudent(idRaw: unknown): Promise<ActionResult> {
  const id = Number(idRaw);
  if (!id) return { ok: false, error: "Invalid student." };

  const history = await sqlGet<{ attendance: number; payments: number }>(
    `SELECT
       (SELECT COUNT(*) FROM attendance WHERE student_id = ?) AS attendance,
       (SELECT COUNT(*) FROM payments WHERE student_id = ?) AS payments`,
    [id, id],
  );
  if ((history?.attendance ?? 0) > 0 || (history?.payments ?? 0) > 0) {
    return {
      ok: false,
      error:
        "This student has attendance or payments, so those rows were kept. Uncheck Active to hide them.",
    };
  }

  const { error } = await service().from("students").delete().eq("id", id);
  if (error) return fail(new Error(error.message), "Could not delete the student.");
  return { ok: true };
}

async function isHolidayDate(classId: number, attendedOn: string) {
  const { year, week } = getISOWeekParts(new Date(`${attendedOn}T00:00:00`));
  const row = await sqlGet<{ id: number }>(
    `SELECT id
     FROM class_holidays
     WHERE class_id = ?
       AND (
         holiday_on = ?
         OR (holiday_on IS NULL AND year = ? AND week = ?)
       )`,
    [classId, attendedOn, year, week],
  );
  return Boolean(row);
}

export async function setAttendance(input: {
  student_id?: unknown;
  year?: unknown;
  week?: unknown;
  attended?: unknown;
  attended_on?: unknown;
}): Promise<ActionResult> {
  const studentId = Number(input.student_id);
  const attended =
    input.attended === false || input.attended === 0 || input.attended === "0" ? 0 : 1;
  const attendedOn = parseISODate(input.attended_on);
  const fromDate = attendedOn ? getISOWeekParts(new Date(`${attendedOn}T00:00:00`)) : null;
  const year = fromDate?.year ?? Number(input.year);
  const week = fromDate?.week ?? Number(input.week);

  if (!studentId || !year || !Number.isFinite(week) || week < 1 || week > 53) {
    return { ok: false, error: "Student, year, and week are required." };
  }

  const student = await sqlGet<{ id: number; class_id: number }>(
    `SELECT id, class_id FROM students WHERE id = ?`,
    [studentId],
  );
  if (!student) return { ok: false, error: "Student not found." };

  const db = service();
  if (!attended) {
    const query = db.from("attendance").delete().eq("student_id", studentId);
    const { error } = attendedOn
      ? await query.eq("attended_on", attendedOn)
      : await query.eq("year", year).eq("week", week);
    if (error) return fail(new Error(error.message), "Could not update attendance.");
    return { ok: true };
  }

  const onDate = attendedOn || defaultAttendedOn(year, week);
  if (!parseISODate(onDate)) {
    return { ok: false, error: "Attendance date must be YYYY-MM-DD." };
  }
  if (await isHolidayDate(student.class_id, onDate)) {
    return { ok: false, error: "This day is a holiday and does not count toward fees." };
  }

  const onParts = getISOWeekParts(new Date(`${onDate}T00:00:00`));
  const existing = await db
    .from("attendance")
    .select("id")
    .eq("student_id", studentId)
    .eq("attended_on", onDate)
    .maybeSingle();
  if (existing.error) return fail(new Error(existing.error.message), "Could not save attendance.");

  const payload = { year: onParts.year, week: onParts.week, attended: 1, attended_on: onDate };
  const saved = existing.data
    ? await db.from("attendance").update(payload).eq("id", existing.data.id)
    : await db.from("attendance").insert({ student_id: studentId, ...payload });
  if (saved.error) return fail(new Error(saved.error.message), "Could not save attendance.");
  return { ok: true };
}

export async function setAttendanceByDate(input: {
  class_id?: unknown;
  attended_on?: unknown;
  student_ids?: unknown;
}): Promise<ActionResult> {
  const classId = Number(input.class_id);
  const attendedOn = parseISODate(input.attended_on);
  const ids = Array.isArray(input.student_ids)
    ? input.student_ids.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
    : String(input.student_ids || "")
        .split(/[\s,]+/)
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0);

  if (!classId) return { ok: false, error: "Class is required." };
  if (!attendedOn) return { ok: false, error: "Pick the class date." };

  const cls = await sqlGet<{ id: number }>(`SELECT id FROM classes WHERE id = ?`, [classId]);
  if (!cls) return { ok: false, error: "Class not found." };
  if (await isHolidayDate(classId, attendedOn)) {
    return { ok: false, error: "This day is a holiday and does not count toward fees." };
  }

  const members = await sqlAll<{ id: number }>(
    `SELECT id FROM students WHERE class_id = ? AND active = 1`,
    [classId],
  );
  const allowed = new Set(members.map((row) => row.id));
  for (const studentId of ids) {
    if (!allowed.has(studentId)) {
      return { ok: false, error: "One of the selected students is not in this class." };
    }
  }

  const present = new Set(ids);
  for (const member of members) {
    const result = await setAttendance({
      student_id: member.id,
      attended: present.has(member.id) ? 1 : 0,
      attended_on: attendedOn,
    });
    if (!result.ok) return result;
  }
  return { ok: true };
}

export async function setClassHoliday(input: {
  class_id?: unknown;
  year?: unknown;
  week?: unknown;
  holiday_on?: unknown;
  holiday?: unknown;
  clear_week?: unknown;
  note?: unknown;
}): Promise<ActionResult> {
  const classId = Number(input.class_id);
  const holidayOn = parseISODate(input.holiday_on);
  const fromDate = holidayOn ? getISOWeekParts(new Date(`${holidayOn}T00:00:00`)) : null;
  const year = fromDate?.year ?? Number(input.year);
  const week = fromDate?.week ?? Number(input.week);
  const holiday = input.holiday === true || input.holiday === 1 || input.holiday === "1";
  const clearWeek = input.clear_week === true || input.clear_week === 1 || input.clear_week === "1";
  const note = String(input.note || "").trim() || null;

  if (!classId || !year || !Number.isFinite(week) || week < 1 || week > 53) {
    return { ok: false, error: "Class, year, and week are required." };
  }

  const cls = await sqlGet<{ id: number }>(`SELECT id FROM classes WHERE id = ?`, [classId]);
  if (!cls) return { ok: false, error: "Class not found." };

  const db = service();
  if (!holiday) {
    if (holidayOn) {
      const removed = await db
        .from("class_holidays")
        .delete()
        .eq("class_id", classId)
        .eq("holiday_on", holidayOn);
      if (removed.error) return fail(new Error(removed.error.message), "Could not update the holiday.");
    }
    if (!holidayOn || clearWeek) {
      const removed = await db
        .from("class_holidays")
        .delete()
        .eq("class_id", classId)
        .is("holiday_on", null)
        .eq("year", year)
        .eq("week", week);
      if (removed.error) return fail(new Error(removed.error.message), "Could not update the holiday.");
    }
    return { ok: true };
  }

  if (holidayOn) {
    const existing = await db
      .from("class_holidays")
      .select("id")
      .eq("class_id", classId)
      .eq("holiday_on", holidayOn)
      .maybeSingle();
    if (existing.error) return fail(new Error(existing.error.message), "Could not save the holiday.");
    const saved = existing.data
      ? await db.from("class_holidays").update({ year, week, note }).eq("id", existing.data.id)
      : await db.from("class_holidays").insert({ class_id: classId, year, week, holiday_on: holidayOn, note });
    if (saved.error) return fail(new Error(saved.error.message), "Could not save the holiday.");
    return { ok: true };
  }

  const existing = await db
    .from("class_holidays")
    .select("id")
    .eq("class_id", classId)
    .is("holiday_on", null)
    .eq("year", year)
    .eq("week", week)
    .maybeSingle();
  if (existing.error) return fail(new Error(existing.error.message), "Could not save the holiday.");
  const saved = existing.data
    ? await db.from("class_holidays").update({ note }).eq("id", existing.data.id)
    : await db
        .from("class_holidays")
        .insert({ class_id: classId, year, week, holiday_on: null, note });
  if (saved.error) return fail(new Error(saved.error.message), "Could not save the holiday.");
  return { ok: true };
}

async function savePayment(input: {
  studentId: number;
  studentName: string;
  period: PaymentPeriod;
  amount: number;
  paidOn: string;
  note: string | null;
}): Promise<ActionResult> {
  const db = service();
  const existing = await db
    .from("payments")
    .select("id")
    .eq("student_id", input.studentId)
    .eq("year", input.period.year)
    .eq("month", input.period.month)
    .eq("week", input.period.week)
    .eq("slot", input.period.slot)
    .maybeSingle();
  if (existing.error) return fail(new Error(existing.error.message), "Could not save the payment.");

  const payload = {
    student_name: input.studentName,
    amount: input.amount,
    paid_on: input.paidOn,
    note: input.note,
  };
  const saved = existing.data
    ? await db.from("payments").update(payload).eq("id", existing.data.id)
    : await db.from("payments").insert({
        student_id: input.studentId,
        year: input.period.year,
        month: input.period.month,
        week: input.period.week,
        slot: input.period.slot,
        ...payload,
      });
  if (saved.error) return fail(new Error(saved.error.message), "Could not save the payment.");
  return { ok: true };
}

export async function markPaid(input: {
  student_id?: unknown;
  year?: unknown;
  month?: unknown;
  week?: unknown;
  slot?: unknown;
  periods?: unknown;
  amount?: unknown;
  note?: unknown;
  paid_on?: unknown;
  class_date?: unknown;
}): Promise<ActionResult> {
  const studentId = Number(input.student_id);
  const year = Number(input.year);
  const monthRaw = Number(input.month);
  const weekRaw = Number(input.week || 0);
  const amountRaw = input.amount;
  const note = String(input.note || "").trim() || null;
  const paidOn = String(input.paid_on || "").trim() || new Date().toLocaleDateString("en-CA");

  if (!studentId || !year) return { ok: false, error: "Missing payment details." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) {
    return { ok: false, error: "Payment date must be YYYY-MM-DD." };
  }

  const student = await sqlGet<{
    id: number;
    name: string;
    monthly_fee: number;
    billing_period: BillingPeriod;
  }>(
    `SELECT s.id, s.name, c.monthly_fee, c.billing_period
     FROM students s
     JOIN classes c ON c.id = s.class_id
     WHERE s.id = ?`,
    [studentId],
  );
  if (!student) return { ok: false, error: "Student not found." };

  let periods = parsePeriods({
    year,
    month: monthRaw,
    week: weekRaw,
    slot: input.slot,
    periods: input.periods,
  });
  const classDate = parseISODate(input.class_date) || dailySlotToDate(Number(input.slot));
  if (student.billing_period === "daily") {
    periods = dailyPeriodsFrom(periods, classDate);
    if (periods.length === 0) {
      return { ok: false, error: "Select at least one present day to pay." };
    }
  } else {
    periods = periods.map((period) => ({ ...period, week: 0 }));
    if (periods.length === 0) {
      return { ok: false, error: "Select at least one month to pay." };
    }
  }

  const amount =
    amountRaw !== null && amountRaw !== undefined && String(amountRaw).trim() !== ""
      ? Number(amountRaw)
      : student.monthly_fee * periods.length;
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false, error: "Invalid payment amount." };
  }

  const perPeriod = Math.round(amount / periods.length);
  for (const period of periods) {
    const saved = await savePayment({
      studentId,
      studentName: student.name,
      period,
      amount: perPeriod,
      paidOn,
      note,
    });
    if (!saved.ok) return saved;
  }
  return { ok: true };
}

export async function markUnpaid(input: {
  student_id?: unknown;
  year?: unknown;
  month?: unknown;
  week?: unknown;
  slot?: unknown;
  periods?: unknown;
  class_date?: unknown;
}): Promise<ActionResult> {
  const studentId = Number(input.student_id);
  const year = Number(input.year);
  const monthRaw = Number(input.month);
  const weekRaw = Number(input.week || 0);

  if (!studentId || !year) return { ok: false, error: "Missing payment details." };

  const student = await sqlGet<{ billing_period: BillingPeriod }>(
    `SELECT c.billing_period
     FROM students s
     JOIN classes c ON c.id = s.class_id
     WHERE s.id = ?`,
    [studentId],
  );
  if (!student) return { ok: false, error: "Student not found." };

  let periods = parsePeriods({
    year,
    month: monthRaw,
    week: weekRaw,
    slot: input.slot,
    periods: input.periods,
  });
  const classDate = parseISODate(input.class_date) || dailySlotToDate(Number(input.slot));
  if (student.billing_period === "daily") {
    periods = dailyPeriodsFrom(periods, classDate);
    if (periods.length === 0) {
      return { ok: false, error: "Select at least one class day to remove." };
    }
  } else {
    periods = periods.map((period) => ({ ...period, week: 0 }));
    if (periods.length === 0) {
      return { ok: false, error: "Select at least one month to remove." };
    }
  }

  const db = service();
  for (const period of periods) {
    const { error } = await db
      .from("payments")
      .delete()
      .eq("student_id", studentId)
      .eq("year", period.year)
      .eq("month", period.month)
      .eq("week", period.week)
      .eq("slot", period.slot);
    if (error) return fail(new Error(error.message), "Could not update the payment.");
  }
  return { ok: true };
}
