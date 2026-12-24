import { matchStoredStudentNumber } from "@ict/core";
import { createServiceClient } from "@ict/core/server";
import { readSupabaseConfig } from "@ict/core/config";

const NOTES = [
  "You're here. Have a lovely class.",
  "Present and ready. Today is going to be a good one.",
  "Saved you a seat. Go on in.",
];

export function checkInNote(name: string): string {
  const total = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return NOTES[total % NOTES.length] ?? NOTES[0];
}

export function studentPhotoPublicUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const config = readSupabaseConfig();
  if (!config) return null;
  return `${config.url}/storage/v1/object/public/student-photos/${path}`;
}

export async function loadStudentPhoto(studentCode: string): Promise<string | null> {
  try {
    const service = createServiceClient();
    if (!service) return null;
    const profiles = await service.from("profiles").select("student_code, photo_path").eq("role", "student");
    if (profiles.error) return null;
    const stored = matchStoredStudentNumber(
      studentCode,
      (profiles.data ?? []).map((row) => String(row.student_code ?? "")),
    );
    const profile = { data: (profiles.data ?? []).find((row) => row.student_code === stored) ?? null };
    if (!profile.data) return null;
    const path = profile.data.photo_path;
    const url = typeof path === "string" ? studentPhotoPublicUrl(path) : null;
    return url ? `${url}?v=${Date.now()}` : null;
  } catch {
    return null;
  }
}

export function imageKind(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}
