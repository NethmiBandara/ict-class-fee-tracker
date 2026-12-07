const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,31}$/;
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

export function isStudentCode(value: string): boolean {
  return CODE_RE.test(value);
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
