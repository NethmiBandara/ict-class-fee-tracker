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
  isStudentNumber,
  matchStoredStudentNumber,
  nextStudentNumber,
  normalizeDisplayName,
  rosterStudentId,
  normalizeEmail,
  normalizeNote,
  normalizeStudentNumber,
  todayInColombo,
  type ActionResult,
  type CheckInResult,
} from "@ict/core";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getViewer, readViewer, safeNext } from "@/lib/auth";
import { openLegacyPasswordSession } from "@/lib/legacy-account";
import { friendlyDbError } from "@/lib/errors";
import {
  STUDENT_COOKIE,
  readStudentSession,
  sealStudentNumber,
  studentCookieOptions,
} from "@/lib/student-session";
import { createSupabaseServerClient } from "@/lib/supabase";
import { checkInNote, imageKind, loadStudentPhoto } from "@/lib/student-photo";
import {
  formatPhoneNumbers,
  isPhoneNumber,
  isSchoolName,
  parsePhoneNumbers,
} from "@/lib/student-record";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function refreshClass() {
  revalidatePath("/teacher");
  revalidatePath("/student");
  revalidatePath("/student/details");
  revalidatePath("/classroom");
}

function readCheckIn(data: unknown): CheckInResult {
  if (!data || typeof data !== "object") {
    return { ok: false, error: "Check-in could not be saved." };
  }
  const row = data as { ok?: boolean; error?: string; display_name?: string };
  if (row.ok) {
    const displayName = typeof row.display_name === "string" ? row.display_name : "Present";
    return {
      ok: true,
      displayName,
      photoUrl: null,
      note: checkInNote(displayName),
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

async function assignedStudentNumber(
  typed: string,
  missing: string,
): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const code = normalizeStudentNumber(typed);
  if (!isStudentNumber(code)) {
    return { ok: false, error: "Enter your student number, like ICT23 or ICT001." };
  }
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };
  const existing = await service.from("profiles").select("student_code").eq("role", "student");
  if (existing.error) {
    return { ok: false, error: friendlyDbError(existing.error.message, "That number could not be checked.") };
  }
  const stored = matchStoredStudentNumber(
    code,
    (existing.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  if (!stored) return { ok: false, error: missing };
  return { ok: true, code: stored };
}

export async function signInWithStudentNumber(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const assigned = await assignedStudentNumber(
    String(formData.get("studentCode") ?? ""),
    "That student number is not in this class.",
  );
  if (!assigned.ok) return assigned;

  const sealed = sealStudentNumber(assigned.code);
  if (!sealed) return { ok: false, error: "Sign-in could not be finished. Try again." };
  const jar = await cookies();
  jar.set(STUDENT_COOKIE, sealed, studentCookieOptions());
  redirect("/student");
}

export async function signUp(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const wantsTeacher = String(formData.get("account") ?? "") === "teacher";

  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }
  if (!isEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (!isPassword(password)) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not connected yet." };
  }

  const teacherTaken = await teacherAccountExists();
  if (wantsTeacher && teacherTaken) {
    return {
      ok: false,
      error: "The teacher account already exists. Students sign in with their number.",
    };
  }
  if (!wantsTeacher || teacherTaken) {
    return {
      ok: false,
      error: "Students do not create a password. Sign in with the student number from the teacher, like ICT001. An old IT number still works.",
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { role: "teacher", display_name: displayName },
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

  redirect("/dashboard");
}

export async function signOut(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  const jar = await cookies();
  jar.set(STUDENT_COOKIE, "", { ...studentCookieOptions(), maxAge: 0 });
  const next = String(formData.get("next") ?? "");
  redirect(next === "/classroom" || next === "/login/student" ? next : "/login");
}

export async function classroomCheckIn(
  _prev: CheckInResult | null,
  formData: FormData,
): Promise<CheckInResult> {
  const assigned = await assignedStudentNumber(
    String(formData.get("studentCode") ?? ""),
    "That student ID is not registered.",
  );
  if (!assigned.ok) return assigned;

  const supabase = createAnonClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const { data, error } = await supabase.rpc("classroom_check_in", {
    p_student_code: assigned.code,
  });
  if (error) {
    return {
      ok: false,
      error: friendlyDbError(error.message, "Check-in could not be saved."),
    };
  }
  return finishCheckIn(assigned.code, data);
}

export async function studentCheckIn(
  _prev: CheckInResult | null,
  formData: FormData,
): Promise<CheckInResult> {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "student") {
    return { ok: false, error: "Sign in with your student account to check in." };
  }

  const assigned = await assignedStudentNumber(
    String(formData.get("studentCode") ?? ""),
    "That student ID is not registered.",
  );
  if (!assigned.ok) return assigned;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase is not connected yet." };

  const { data, error } = await supabase.rpc("student_check_in", {
    p_student_code: assigned.code,
  });
  if (error) {
    return {
      ok: false,
      error: friendlyDbError(error.message, "Check-in could not be saved."),
    };
  }
  return finishCheckIn(assigned.code, data);
}

async function finishCheckIn(code: string, data: unknown): Promise<CheckInResult> {
  const result = readCheckIn(data);
  if (!result.ok) return result;
  refreshClass();
  return { ...result, photoUrl: await loadStudentPhoto(code) };
}

const PHOTO_BYTES = 2 * 1024 * 1024;

export async function uploadStudentPhoto(formData: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer?.role === "teacher") {
    return { ok: false, error: "Sign in with your student number to add a photo." };
  }
  const code =
    viewer?.role === "student" && viewer.studentCode
      ? viewer.studentCode
      : await readStudentSession();
  if (!code) return { ok: false, error: "Sign in with your student number first." };

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a photo first." };
  }
  if (file.size > PHOTO_BYTES) return { ok: false, error: "Use a photo under 2 MB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = imageKind(bytes);
  if (!kind) return { ok: false, error: "Use a JPG, PNG, or WebP photo." };

  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const profiles = await service.from("profiles").select("id, student_code, photo_path").eq("role", "student");
  const stored = matchStoredStudentNumber(
    code,
    (profiles.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  const profile = {
    error: profiles.error,
    data: (profiles.data ?? []).find((row) => row.student_code === stored) ?? null,
  };
  if (profile.error) {
    const missing = /photo_path|schema cache|column/i.test(profile.error.message);
    return {
      ok: false,
      error: missing
        ? "Photo storage is not ready yet. Run the student photo migration in Supabase."
        : friendlyDbError(profile.error.message, "The photo could not be saved."),
    };
  }
  if (!profile.data?.id) return { ok: false, error: "That student number is not in this class." };

  const ext = kind === "jpeg" ? "jpg" : kind;
  const path = `${String(profile.data.id).toLowerCase()}/photo.${ext}`;
  const contentType = kind === "jpeg" ? "image/jpeg" : kind === "png" ? "image/png" : "image/webp";
  const uploaded = await service.storage.from("student-photos").upload(path, bytes, {
    upsert: true,
    contentType,
    cacheControl: "60",
  });
  if (uploaded.error) {
    return {
      ok: false,
      error: "The photo could not be saved. Run the student photo migration in Supabase, then try again.",
    };
  }

  const previous = typeof profile.data.photo_path === "string" ? profile.data.photo_path : null;
  if (previous && previous !== path) {
    await service.storage.from("student-photos").remove([previous]);
  }

  const saved = await service.from("profiles").update({ photo_path: path }).eq("id", profile.data.id);
  if (saved.error) {
    return { ok: false, error: friendlyDbError(saved.error.message, "The photo could not be saved.") };
  }
  refreshClass();
  return { ok: true, message: "Photo saved." };
}

async function currentStudentCode(): Promise<string | null> {
  const viewer = await getViewer();
  if (viewer?.role === "teacher") return null;
  if (viewer?.role === "student" && viewer.studentCode) return viewer.studentCode;
  return readStudentSession();
}

export async function updateOwnStudentDetails(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const code = await currentStudentCode();
  if (!code) return { ok: false, error: "Sign in with your student number first." };

  const name = normalizeDisplayName(String(formData.get("name") ?? ""));
  const school = String(formData.get("school") ?? "").trim().replace(/\s+/g, " ");
  const phones = parsePhoneNumbers(String(formData.get("phones") ?? ""));
  if (!isDisplayName(name)) return { ok: false, error: "Name must be 2–80 characters." };
  if (!isSchoolName(school)) return { ok: false, error: "School must be 2–80 characters." };
  if (phones.some((phone) => !isPhoneNumber(phone))) {
    return { ok: false, error: "Each phone number must have 7–15 digits." };
  }
  if (phones.length > 4) return { ok: false, error: "Save up to 4 phone numbers." };

  const service = createServiceClient();
  if (!service) return { ok: false, error: "Supabase is not connected yet." };

  const [profiles, students] = await Promise.all([
    service.from("profiles").select("id, student_code").eq("role", "student"),
    service.from("students").select("id"),
  ]);
  if (profiles.error || students.error) {
    return {
      ok: false,
      error: friendlyDbError(profiles.error?.message || students.error?.message || "", "Your details could not be saved."),
    };
  }
  const stored = matchStoredStudentNumber(
    code,
    (profiles.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  const profile = (profiles.data ?? []).find((row) => row.student_code === stored);
  if (!profile) return { ok: false, error: "That student number is not in this class." };

  const studentId = rosterStudentId(
    String(profile.student_code ?? ""),
    (students.data ?? []).flatMap((row) => {
      const id = Number(row.id);
      return Number.isInteger(id) && id > 0 ? [id] : [];
    }),
    (profiles.data ?? []).map((row) => String(row.student_code ?? "")),
  );
  if (!studentId) return { ok: false, error: "Your class record could not be found." };

  const phone = phones.length > 0 ? formatPhoneNumbers(phones) : null;
  const changes: { name: string; phone: string | null; school?: string | null } = { name, phone };
  if (school || formData.has("school")) changes.school = school || null;

  const saved = await service.from("students").update(changes).eq("id", studentId);
  if (saved.error) {
    const missingSchool = /school|schema cache|column/i.test(saved.error.message);
    if (missingSchool && school) {
      return {
        ok: false,
        error: "School cannot be saved yet. Run the student profile migration in Supabase, then try again.",
      };
    }
    if (missingSchool) {
      const retry = await service.from("students").update({ name, phone }).eq("id", studentId);
      if (retry.error) {
        return { ok: false, error: friendlyDbError(retry.error.message, "Your details could not be saved.") };
      }
    } else {
      return { ok: false, error: friendlyDbError(saved.error.message, "Your details could not be saved.") };
    }
  }

  const named = await service.from("profiles").update({ display_name: name }).eq("id", profile.id);
  if (named.error) {
    return { ok: false, error: friendlyDbError(named.error.message, "Your name could not be saved.") };
  }

  refreshClass();
  return { ok: true, message: "Your details were saved." };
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

function readNewStudent(formData: FormData): ActionResult | { displayName: string } {
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }
  return { displayName };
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

  const existing = await service.from("profiles").select("student_code").eq("role", "student");
  if (existing.error) {
    return { ok: false, error: friendlyDbError(existing.error.message, "The student could not be added.") };
  }
  let studentCode: string;
  try {
    studentCode = nextStudentNumber((existing.data ?? []).map((row) => String(row.student_code ?? "")));
  } catch {
    return { ok: false, error: "No student numbers are left." };
  }
  const email = `${studentCode.toLowerCase()}@example.com`;
  const password = randomBytes(24).toString("base64url");

  const { error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      role: "student",
      display_name: fields.displayName,
      student_code: studentCode,
    },
  });
  if (error) {
    return { ok: false, error: friendlyDbError(error.message, "The student could not be added.") };
  }
  refreshClass();
  return { ok: true, message: `Added ${studentCode}. They sign in with that number. No password.` };
}

export async function updateStudent(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const gate = await requireTeacher();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const studentId = String(formData.get("studentId") ?? "");
  const displayName = normalizeDisplayName(String(formData.get("displayName") ?? ""));
  if (!UUID_RE.test(studentId)) return { ok: false, error: "Student not found." };
  if (!isDisplayName(displayName)) {
    return { ok: false, error: "Display name must be 2–80 characters." };
  }

  const { data, error } = await gate.supabase
    .from("profiles")
    .update({ display_name: displayName })
    .eq("id", studentId)
    .eq("role", "student")
    .select("id");
  if (error) return { ok: false, error: friendlyDbError(error.message, "Could not update the student.") };
  if (!data?.length) return { ok: false, error: "Student not found." };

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
