const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,31}$/;
const STUDENT_NUMBER_RE = /^IC?T(\d{3,4})$/;
const NEW_STUDENT_NUMBER_RE = /^ICT(\d{3,4})$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function isDisplayName(value: string): boolean {
  return value.length >= 2 && value.length <= 80;
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 160;
}

export function normalizeStudentCode(value: string): string {
  return value.trim().toUpperCase();
}

/** Login numbers ignore spaces, hyphens, and hidden characters. IT001 and ICT001 stay intact. */
export function normalizeStudentNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isStudentCode(value: string): boolean {
  return CODE_RE.test(value);
}

/** Existing class numbers look like IT001. New ones look like ICT001. */
export function isStudentNumber(value: string): boolean {
  const match = STUDENT_NUMBER_RE.exec(value);
  if (!match) return false;
  return Number(match[1]) >= 1;
}

export function nextStudentNumber(existing: string[]): string {
  let max = 0;
  for (const code of existing) {
    const match = NEW_STUDENT_NUMBER_RE.exec(code);
    if (!match) continue;
    max = Math.max(max, Number(match[1]));
  }
  const next = max + 1;
  if (next > 9999) {
    throw new Error("No student numbers left.");
  }
  return `ICT${String(next).padStart(3, "0")}`;
}

export function isPassword(value: string): boolean {
  return value.length >= 8 && value.length <= 200;
}

export function isIsoDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isPeriod(value: string): boolean {
  const match = PERIOD_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  return year >= 2000 && year <= 2100;
}

export function normalizeNote(value: string): string | null {
  const note = value.trim().replace(/\s+/g, " ");
  return note.length === 0 ? null : note;
}
