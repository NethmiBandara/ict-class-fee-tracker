"use server";

import {
  createAnonClient,
  createServiceClient,
  teacherAccountExists,
} from "@ict/core/server";
import {
  isDisplayName,
  isEmail,
  isIsoDate,
  isPassword,
  isPeriod,
  isStudentCode,
  normalizeDisplayName,
  normalizeEmail,
  normalizeNote,
  normalizeStudentCode,
  todayInColombo,
  type ActionResult,
  type CheckInResult,
} from "@ict/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer, readViewer, safeNext } from "@/lib/auth";
import { openLegacyPasswordSession } from "@/lib/legacy-account";
import { friendlyDbError } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function refreshClass() {
  revalidatePath("/teacher");
  revalidatePath("/student");
  revalidatePath("/classroom");
}

function readCheckIn(data: unknown): CheckInResult {
  if (!data || typeof data !== "object") {
    return { ok: false, error: "Check-in could not be saved." };
  }
  const row = data as { ok?: boolean; error?: string; display_name?: string };
  if (row.ok) {
    return {
      ok: true,
      displayName: typeof row.display_name === "string" ? row.display_name : "Present",
    };
  }
  return {
    ok: false,
    error: typeof row.error === "string" ? row.error : "Check-in could not be saved.",
  };
}

async function requireTeacher() {
  const viewer = await getViewer();
  if (!viewer) {
    return { supabase: null, error: "Sign in as the teacher." };
  }
  if (viewer.role !== "teacher") {
    return { supabase: null, error: "Only the teacher can do that." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { supabase: null, error: "Supabase is not connected yet." };
  }
  return { supabase, error: null };
}

export async function signIn(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!isEmail(email) || password.length < 1 || password.length > 200) {
    return { ok: false, error: "Enter the email and password for your account." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const legacy = await openLegacyPasswordSession(supabase, email, password);
    if (legacy === "mismatch") {
      return { ok: false, error: "That email and password did not match." };
    }
    if (legacy === "unavailable") {
      return {
        ok: false,
        error: "That password matches the existing class account, but sign-in could not be finished. Try again.",
      };
    }
  }

  const viewer = await readViewer(supabase);
  if (!viewer) {
    return {
      ok: false,
      error: "Signed in, but there is no profile yet. Run the Supabase migration.",
    };
  }
  redirect(safeNext(String(formData.get("next") ?? ""), viewer.role));
}

export async function signUp(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const studentCode = normalizeStudentCode(String(formData.get("studentCode") ?? ""));
  const wantsTeacher = String(formData.get("account") ?? "") === "teacher";

  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }
  if (!isEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (!isPassword(password)) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  const supabase = await createSupabaseServerClient();
  const service = createServiceClient();
  if (!supabase || !service) {
    return { ok: false, error: "Supabase is not connected yet." };
  }

  const teacherTaken = await teacherAccountExists();
  if (wantsTeacher && teacherTaken) {
    return {
      ok: false,
      error: "The teacher account already exists. Create a student account instead.",
    };
  }
  const asTeacher = wantsTeacher && !teacherTaken;
  if (!asTeacher && !isStudentCode(studentCode)) {
    return {
      ok: false,
      error: "Enter a student ID using letters, numbers, or hyphens (2–32 characters).",
    };
  }

  if (!asTeacher) {
    const existing = await service
      .from("profiles")
      .select("id")
      .eq("student_code", studentCode)
      .maybeSingle();
    if (existing.data) {
      return { ok: false, error: "That student ID is already registered." };
    }
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: asTeacher
        ? { role: "teacher", display_name: displayName }
        : { role: "student", display_name: displayName, student_code: studentCode },
    },
  });

  if (error) {
    return {
      ok: false,
      error: friendlyDbError(error.message, "The account could not be created."),
    };
  }
  if (!data.session) {
    return {
      ok: false,
      error:
        "The account was created, but email confirmation is still on. In Supabase, open Authentication → Sign In / Providers → Email and turn off Confirm email, then sign in.",
    };
  }

  redirect(asTeacher ? "/teacher" : "/student");
}

export async function signOut(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect(String(formData.get("next") ?? "") === "/classroom" ? "/classroom" : "/login");
}

export async function classroomCheckIn(
  _prev: CheckInResult | null,
  formData: FormData,
): Promise<CheckInResult> {
  const code = normalizeStudentCode(String(formData.get("studentCode") ?? ""));
  if (!code) return { ok: false, error: "Enter a student ID." };
  if (!isStudentCode(code)) {
    return { ok: false, error: "That student ID is not registered." };
  }

  const supabase = createAnonClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const { data, error } = await supabase.rpc("classroom_check_in", {
    p_student_code: code,
  });
  if (error) {
    return {
      ok: false,
      error: friendlyDbError(error.message, "Check-in could not be saved."),
    };
  }
  const result = readCheckIn(data);
  if (result.ok) refreshClass();
  return result;
}

export async function studentCheckIn(
  _prev: CheckInResult | null,
  formData: FormData,
): Promise<CheckInResult> {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "student") {
    return { ok: false, error: "Sign in with your student account to check in." };
  }

  const code = normalizeStudentCode(String(formData.get("studentCode") ?? ""));
  if (!code) return { ok: false, error: "Enter your student ID." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const { data, error } = await supabase.rpc("student_check_in", {
    p_student_code: code,
  });
  if (error) {
    return {
      ok: false,
      error: friendlyDbError(error.message, "Check-in could not be saved."),
    };
  }
  const result = readCheckIn(data);
  if (result.ok) refreshClass();
  return result;
}

async function classDateFrom(formData: FormData): Promise<string | null> {
  const classDate = String(formData.get("classDate") ?? "");
  return isIsoDate(classDate) ? classDate : null;
}

export async function openClassDay(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const classDate = await classDateFrom(formData);
  if (!classDate) return { ok: false, error: "Choose a valid class day." };

  const { error } = await gate.supabase.from("class_days").upsert(
    { class_date: classDate, kind: "class", note: null },
    { onConflict: "class_date" },
  );
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not open that day.") };
  refreshClass();
  return { ok: true, message: "Opened as a class day." };
}

export async function markHoliday(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const classDate = await classDateFrom(formData);
  if (!classDate) return { ok: false, error: "Choose a valid day." };
  const note = normalizeNote(String(formData.get("note") ?? ""));
  if (note && note.length > 500) {
    return { ok: false, error: "Note must be 500 characters or fewer." };
  }

  const saved = await gate.supabase.from("class_days").upsert(
    { class_date: classDate, kind: "holiday", note },
    { onConflict: "class_date" },
  );
  if (saved.error) {
    return { ok: false, error: friendlyDbError(saved.error.message, "Could not mark the holiday.") };
  }
  const cleared = await gate.supabase.from("tuition_attendance").delete().eq("class_date", classDate);
  if (cleared.error) {
    return {
      ok: false,
      error: friendlyDbError(cleared.error.message, "The holiday was saved, but present marks could not be cleared."),
    };
  }
  refreshClass();
  return { ok: true, message: "Marked as a holiday. It is not an absence." };
}

export async function removeHoliday(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const classDate = await classDateFrom(formData);
  if (!classDate) return { ok: false, error: "Choose a valid day." };

  const { data, error } = await gate.supabase
    .from("class_days")
    .delete()
    .eq("class_date", classDate)
    .eq("kind", "holiday")
    .select("class_date");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not remove the holiday.") };
  if (!data?.length) return { ok: false, error: "That day is not a holiday." };
  refreshClass();
  return { ok: true, message: "Holiday removed." };
}

export async function markPresent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  const classDate = await classDateFrom(formData);
  if (!UUID_RE.test(studentId) || !classDate) {
    return { ok: false, error: "Choose a student and a class day." };
  }

  const student = await gate.supabase
    .from("profiles")
    .select("id")
    .eq("id", studentId)
    .eq("role", "student")
    .maybeSingle();
  if (!student.data) return { ok: false, error: "Student not found." };

  const day = await gate.supabase
    .from("class_days")
    .select("kind")
    .eq("class_date", classDate)
    .maybeSingle();
  if (day.error) return { ok: false, error: friendlyDbError(day.error.message, "Could not open that day.") };
  if (day.data?.kind === "holiday") {
    return { ok: false, error: "That day is a holiday. Open it as a class day first." };
  }
  if (!day.data) {
    const opened = await gate.supabase
      .from("class_days")
      .insert({ class_date: classDate, kind: "class" });
    if (opened.error) {
      return { ok: false, error: friendlyDbError(opened.error.message, "Could not open that day.") };
    }
  }

  const saved = await gate.supabase.from("tuition_attendance").upsert(
    { student_id: studentId, class_date: classDate, source: "teacher" },
    { onConflict: "student_id,class_date", ignoreDuplicates: true },
  );
  if (saved.error) {
    return { ok: false, error: friendlyDbError(saved.error.message, "Could not mark present.") };
  }
  refreshClass();
  return { ok: true, message: "Marked present." };
}

export async function clearPresent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  const classDate = await classDateFrom(formData);
  if (!UUID_RE.test(studentId) || !classDate) {
    return { ok: false, error: "Choose a student and a class day." };
  }

  const { error } = await gate.supabase
    .from("tuition_attendance")
    .delete()
    .eq("student_id", studentId)
    .eq("class_date", classDate);
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not clear attendance.") };
  refreshClass();
  return { ok: true, message: "Present mark cleared." };
}

function readNewStudent(formData: FormData): ActionResult | {
  displayName: string;
  email: string;
  studentCode: string;
  password: string;
} {
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const studentCode = normalizeStudentCode(String(formData.get("studentCode") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!isStudentCode(studentCode)) {
    return {
      ok: false,
      error: "Enter a student ID using letters, numbers, or hyphens (2–32 characters).",
    };
  }
  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }
  if (!isEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (!isPassword(password)) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  return { displayName, email, studentCode, password };
}

export async function createStudent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const fields = readNewStudent(formData);
  if ("ok" in fields) return fields;

  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const existingCode = await service
    .from("profiles")
    .select("id")
    .eq("student_code", fields.studentCode)
    .maybeSingle();
  if (existingCode.data) return { ok: false, error: "That student ID is already registered." };

  const { error } = await service.auth.admin.createUser({
    email: fields.email,
    password: fields.password,
    email_confirm: true,
    user_metadata: {
      role: "student",
      display_name: fields.displayName,
      student_code: fields.studentCode,
    },
  });
  if (error) {
    return { ok: false, error: friendlyDbError(error.message, "The student account could not be created.") };
  }
  refreshClass();
  return { ok: true, message: "Student account created." };
}

export async function updateStudent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  const studentCode = normalizeStudentCode(String(formData.get("studentCode") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!UUID_RE.test(studentId)) return { ok: false, error: "Student not found." };
  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }
  if (!isStudentCode(studentCode)) {
    return {
      ok: false,
      error: "Enter a student ID using letters, numbers, or hyphens (2–32 characters).",
    };
  }
  if (password && !isPassword(password)) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  const { data, error } = await gate.supabase
    .from("profiles")
    .update({ display_name: displayName, student_code: studentCode })
    .eq("id", studentId)
    .eq("role", "student")
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not update the student.") };
  if (!data?.length) return { ok: false, error: "Student not found." };

  if (password) {
    const service = createServiceClient();
    if (!service) return { ok: false, error: "Supabase is not connected yet." };
    const updated = await service.auth.admin.updateUserById(studentId, { password });
    if (updated.error) {
      return {
        ok: false,
        error: friendlyDbError(updated.error.message, "The name was saved, but the password was not changed."),
      };
    }
  }

  refreshClass();
  return { ok: true, message: "Student saved." };
}

export async function deleteStudent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  if (String(formData.get("confirm") ?? "") !== "yes") {
    return { ok: false, error: "Confirm before removing the student." };
  }
  if (!UUID_RE.test(studentId)) return { ok: false, error: "Student not found." };

  const student = await gate.supabase
    .from("profiles")
    .select("id")
    .eq("id", studentId)
    .eq("role", "student")
    .maybeSingle();
  if (!student.data) return { ok: false, error: "Student not found." };

  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };
  const { error } = await service.auth.admin.deleteUser(studentId);
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not remove the student.") };
  refreshClass();
  return { ok: true, message: "Student removed." };
}

export async function recordPayment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  const period = String(formData.get("period") ?? "");
  const amount = Number(formData.get("amount"));
  const status = formData.get("status") === "paid" ? "paid" : "due";
  const paidOn = String(formData.get("paidOn") ?? "");
  const note = normalizeNote(String(formData.get("note") ?? ""));

  if (!UUID_RE.test(studentId)) return { ok: false, error: "Choose a student." };
  if (!isPeriod(period)) return { ok: false, error: "Choose a month." };
  if (!Number.isInteger(amount) || amount <= 0 || amount > 10_000_000) {
    return { ok: false, error: "Enter the amount in rupees." };
  }
  if (note && note.length > 500) {
    return { ok: false, error: "Note must be 500 characters or fewer." };
  }
  if (status === "paid" && !isIsoDate(paidOn)) {
    return { ok: false, error: "Enter the date the fee was paid." };
  }

  const student = await gate.supabase
    .from("profiles")
    .select("id")
    .eq("id", studentId)
    .eq("role", "student")
    .maybeSingle();
  if (!student.data) return { ok: false, error: "Student not found." };

  const { error } = await gate.supabase.from("tuition_payments").insert({
    student_id: studentId,
    period,
    amount_lkr: amount,
    status,
    paid_on: status === "paid" ? paidOn : null,
    note,
  });
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not record the payment.") };
  refreshClass();
  return { ok: true, message: status === "paid" ? "Payment recorded." : "Fee marked as still due." };
}

export async function markPaymentPaid(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const paymentId = Number(formData.get("paymentId"));
  const paidOn = String(formData.get("paidOn") ?? "") || todayInColombo();
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return { ok: false, error: "Payment not found." };
  }
  if (!isIsoDate(paidOn)) return { ok: false, error: "Enter the date the fee was paid." };

  const { data, error } = await gate.supabase
    .from("tuition_payments")
    .update({ status: "paid", paid_on: paidOn })
    .eq("id", paymentId)
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not mark the payment as paid.") };
  if (!data?.length) return { ok: false, error: "Payment not found." };
  refreshClass();
  return { ok: true, message: "Marked as paid." };
}

export async function markPaymentDue(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const paymentId = Number(formData.get("paymentId"));
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return { ok: false, error: "Payment not found." };
  }

  const { data, error } = await gate.supabase
    .from("tuition_payments")
    .update({ status: "due", paid_on: null })
    .eq("id", paymentId)
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not mark the payment as due.") };
  if (!data?.length) return { ok: false, error: "Payment not found." };
  refreshClass();
  return { ok: true, message: "Marked as still due." };
}

export async function updatePayment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const paymentId = Number(formData.get("paymentId"));
  const amount = Number(formData.get("amount"));
  const note = normalizeNote(String(formData.get("note") ?? ""));
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return { ok: false, error: "Payment not found." };
  }
  if (!Number.isInteger(amount) || amount <= 0 || amount > 10_000_000) {
    return { ok: false, error: "Enter the amount in rupees." };
  }
  if (note && note.length > 500) {
    return { ok: false, error: "Note must be 500 characters or fewer." };
  }

  const { data, error } = await gate.supabase
    .from("tuition_payments")
    .update({ amount_lkr: amount, note })
    .eq("id", paymentId)
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not update the payment.") };
  if (!data?.length) return { ok: false, error: "Payment not found." };
  refreshClass();
  return { ok: true, message: "Payment updated." };
}

export async function removePayment(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const paymentId = Number(formData.get("paymentId"));
  if (String(formData.get("confirm") ?? "") !== "yes") {
    return { ok: false, error: "Confirm before removing the payment." };
  }
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return { ok: false, error: "Payment not found." };
  }

  const { data, error } = await gate.supabase
    .from("tuition_payments")
    .delete()
    .eq("id", paymentId)
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not remove the payment.") };
  if (!data?.length) return { ok: false, error: "Payment not found." };
  refreshClass();
  return { ok: true, message: "Payment removed." };
}
