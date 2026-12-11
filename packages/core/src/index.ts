export {
  dayStatus,
  tallyAttendance,
  type AttendanceTally,
  type ClassDayKind,
  type ClassDayMark,
  type DayStatus,
} from "./attendance";

export {
  currentPeriod,
  datesInPeriod,
  formatClassDate,
  formatLKR,
  formatLongDate,
  formatPeriod,
  todayInColombo,
} from "./format";

export {
  isDisplayName,
  isEmail,
  isIsoDate,
  isPassword,
  isPeriod,
  displayStudentNumber,
  isStudentCode,
  isStudentNumber,
  matchStoredStudentNumber,
  nextStudentNumber,
  normalizeDisplayName,
  normalizeEmail,
  normalizeNote,
  normalizeStudentCode,
  normalizeStudentNumber,
} from "./validation";

export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export type CheckInResult =
  | { ok: true; displayName: string; photoUrl: string | null; note: string }
  | { ok: false; error: string };

export {
  dummyLegacyHash,
  hashLegacyPassword,
  matchesGoogleIdentity,
  verifyLegacyPassword,
  type GoogleIdentity,
  type LegacyIdentity,
} from "./legacy-password";
