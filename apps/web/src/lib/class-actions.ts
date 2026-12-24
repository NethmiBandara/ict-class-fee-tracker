"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getStudentBilling, type StudentBilling } from "@/lib/class-billing";
import {
  createClass as createClassRecord,
  createStudent as createStudentRecord,
  deleteClass as deleteClassRecord,
  deleteStudent as deleteStudentRecord,
  markPaid as markPaidRecord,
  markUnpaid as markUnpaidRecord,
  presentForDate as presentForDateRecord,
  setAttendance as setAttendanceRecord,
  setAttendanceByDate as setAttendanceByDateRecord,
  setClassActive as setClassActiveRecord,
  setClassHoliday as setClassHolidayRecord,
  updateClass as updateClassRecord,
  updateStudent as updateStudentRecord,
  type ActionResult,
} from "@/lib/class-mutations";

async function guard() {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "teacher") redirect("/login");
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/teacher");
  revalidatePath("/classes");
  revalidatePath("/records");
  revalidatePath("/reports");
  revalidatePath("/student");
  revalidatePath("/student/details");
}

export async function createClass(formData: FormData): Promise<ActionResult> {
  await guard();
  const result = await createClassRecord({
    name: String(formData.get("name") || ""),
    monthly_fee: Number(formData.get("monthly_fee") || 0),
    billing_period: String(formData.get("billing_period") || "monthly"),
    students: String(formData.get("students") || ""),
  });
  if (result.ok) {
    revalidateAll();
    if (result.id) revalidatePath(`/classes/${result.id}`);
  }
  return result;
}

export async function updateClass(formData: FormData): Promise<ActionResult> {
  await guard();
  const id = Number(formData.get("id"));
  const result = await updateClassRecord({
    id,
    name: String(formData.get("name") || ""),
    monthly_fee: Number(formData.get("monthly_fee") || 0),
    billing_period: String(formData.get("billing_period") || "monthly"),
  });
  if (result.ok) {
    revalidateAll();
    if (id) revalidatePath(`/classes/${id}`);
  }
  return result;
}

export async function setClassActive(formData: FormData): Promise<ActionResult> {
  await guard();
  const id = Number(formData.get("id"));
  const result = await setClassActiveRecord({
    id,
    active: formData.get("active") === "1",
  });
  if (result.ok) {
    revalidateAll();
    if (id) revalidatePath(`/classes/${id}`);
  }
  return result;
}

export async function presentForDate(classId: number, attendedOn: string) {
  await guard();
  return presentForDateRecord(classId, attendedOn);
}

export async function deleteClass(formData: FormData): Promise<ActionResult> {
  await guard();
  const result = await deleteClassRecord(Number(formData.get("id")));
  if (result.ok) revalidateAll();
  return result;
}

export async function createStudent(formData: FormData): Promise<ActionResult> {
  await guard();
  const classId = Number(formData.get("class_id"));
  const result = await createStudentRecord({
    class_id: classId,
    name: String(formData.get("name") || ""),
    phone: String(formData.get("phone") || ""),
  });
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function updateStudent(formData: FormData): Promise<ActionResult> {
  await guard();
  const id = Number(formData.get("id"));
  const classId = Number(formData.get("class_id"));
  const result = await updateStudentRecord({
    id,
    class_id: Number(formData.get("class_id")),
    name: String(formData.get("name") || ""),
    phone: String(formData.get("phone") || ""),
    active: String(formData.get("active") || "0"),
  });
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function deleteStudent(formData: FormData): Promise<ActionResult> {
  await guard();
  const classId = Number(formData.get("class_id"));
  const result = await deleteStudentRecord(Number(formData.get("id")));
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function markPaid(formData: FormData): Promise<ActionResult> {
  await guard();
  const periodsRaw = String(formData.get("periods") || "").trim();
  const periods = periodsRaw
    ? (JSON.parse(periodsRaw) as Array<{
        year: number;
        month: number;
        slot?: number;
        week?: number;
      }>)
    : undefined;
  const result = await markPaidRecord({
    student_id: Number(formData.get("student_id")),
    year: Number(formData.get("year")),
    month: Number(formData.get("month")),
    week: Number(formData.get("week") || 0),
    slot: Number(formData.get("slot") || 0),
    periods,
    amount: formData.get("amount"),
    note: String(formData.get("note") || ""),
    paid_on: String(formData.get("paid_on") || ""),
    class_date: String(formData.get("class_date") || ""),
  });
  if (result.ok) {
    revalidateAll();
    const classId = Number(formData.get("class_id"));
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function markUnpaid(formData: FormData): Promise<ActionResult> {
  await guard();
  const periodsRaw = String(formData.get("periods") || "").trim();
  const periods = periodsRaw
    ? (JSON.parse(periodsRaw) as Array<{
        year: number;
        month: number;
        slot?: number;
        week?: number;
      }>)
    : undefined;
  const result = await markUnpaidRecord({
    student_id: Number(formData.get("student_id")),
    year: Number(formData.get("year")),
    month: Number(formData.get("month")),
    week: Number(formData.get("week") || 0),
    slot: Number(formData.get("slot") || 0),
    periods,
    class_date: String(formData.get("class_date") || ""),
  });
  if (result.ok) {
    revalidateAll();
    const classId = Number(formData.get("class_id"));
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function loadStudentBilling(studentId: number): Promise<StudentBilling> {
  await guard();
  return getStudentBilling(studentId);
}

export async function setAttendance(formData: FormData): Promise<ActionResult> {
  await guard();
  const classId = Number(formData.get("class_id"));
  const result = await setAttendanceRecord({
    student_id: Number(formData.get("student_id")),
    year: Number(formData.get("year")),
    week: Number(formData.get("week")),
    attended: formData.get("attended") === "1",
    attended_on: String(formData.get("attended_on") || ""),
  });
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function setAttendanceByDate(formData: FormData): Promise<ActionResult> {
  await guard();
  const classId = Number(formData.get("class_id"));
  const result = await setAttendanceByDateRecord({
    class_id: classId,
    attended_on: String(formData.get("attended_on") || ""),
    student_ids: formData.getAll("student_id"),
  });
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}

export async function setClassHoliday(formData: FormData): Promise<ActionResult> {
  await guard();
  const classId = Number(formData.get("class_id"));
  const result = await setClassHolidayRecord({
    class_id: classId,
    year: Number(formData.get("year")),
    week: Number(formData.get("week")),
    holiday_on: String(formData.get("holiday_on") || ""),
    holiday: formData.get("holiday") === "1",
    clear_week: formData.get("clear_week") === "1",
    note: String(formData.get("note") || ""),
  });
  if (result.ok) {
    revalidateAll();
    if (classId) revalidatePath(`/classes/${classId}`);
  }
  return result;
}
