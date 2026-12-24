const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,31}$/;
const STUDENT_NUMBER_RE = /^(ICT|IT)(\d{1,4})$/;
const NEW_STUDENT_NUMBER_RE = /^ICT(\d{1,4})$/;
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

function paddedStudentNumber(value: number): string {
  return `ICT${String(value).padStart(3, "0")}`;
}

export function isStudentCode(value: string): boolean {
  return CODE_RE.test(value);
}

export type ParsedStudentNumber = {
  prefix: "IT" | "ICT";
  value: number;
};

/** IT023 and ICT023 are the same student. IT23 is the same number as IT023. */
export function parseStudentNumber(value: string): ParsedStudentNumber | null {
  const match = STUDENT_NUMBER_RE.exec(normalizeStudentNumber(value));
  if (!match) return null;
  const parsed = Number(match[2]);
  if (parsed < 1 || parsed > 9999) return null;
  return { prefix: match[1] as "IT" | "ICT", value: parsed };
}

export function isStudentNumber(value: string): boolean {
  return parseStudentNumber(value) !== null;
}

export function sameStudentNumber(left: string, right: string): boolean {
  const a = parseStudentNumber(left);
  const b = parseStudentNumber(right);
  return a !== null && b !== null && a.value === b.value;
}

/** The assigned code a typed number refers to. An exact code wins. Otherwise the one stored code with the same number. */
export function matchStoredStudentNumber(typed: string, stored: readonly string[]): string | null {
  if (!parseStudentNumber(typed)) return null;
  const normalized = normalizeStudentNumber(typed);
  const exact = stored.find((code) => normalizeStudentNumber(code) === normalized);
  if (exact) return exact;
  const matches = stored.filter((code) => sameStudentNumber(code, normalized));
  return matches.length === 1 ? matches[0] : null;
}

/** Every student ID uses the ICT prefix. An old IT number keeps the same digits. */
export function displayStudentNumber(value: number | string): string {
  const raw = String(value).trim();
  const parsed = parseStudentNumber(raw);
  if (parsed) return paddedStudentNumber(parsed.value);
  if (/^\d{1,4}$/.test(raw)) {
    const parsedNumber = Number(raw);
    if (parsedNumber >= 1) return paddedStudentNumber(parsedNumber);
  }
  return raw;
}

export function canonicalStudentNumber(value: string): string | null {
  const parsed = parseStudentNumber(value);
  return parsed ? paddedStudentNumber(parsed.value) : null;
}

/** Pair class students, in id order, with login numbers, in number order. */
export function rosterLoginCodes(studentIds: readonly number[], storedCodes: readonly string[]): Map<number, string> {
  const ids = [...studentIds].filter((id) => Number.isInteger(id) && id > 0).sort((a, b) => a - b);
  const codes = storedCodes
    .map((code) => parseStudentNumber(code))
    .filter((parsed): parsed is ParsedStudentNumber => parsed !== null)
    .sort((a, b) => a.value - b.value);
  const map = new Map<number, string>();
  let nextValue = 0;
  for (let index = 0; index < ids.length; index += 1) {
    const assigned = codes[index];
    const value = assigned ? assigned.value : nextValue + 1;
    nextValue = Math.max(nextValue, value);
    map.set(ids[index], paddedStudentNumber(value));
  }
  return map;
}

export function rosterStudentId(
  studentCode: string,
  studentIds: readonly number[],
  storedCodes: readonly string[],
): number | null {
  const wanted = canonicalStudentNumber(studentCode);
  if (!wanted) return null;
  for (const [id, code] of rosterLoginCodes(studentIds, storedCodes)) {
    if (code === wanted) return id;
  }
  return null;
}

export function nextStudentNumber(existing: string[]): string {
  let max = 0;
  for (const code of existing) {
    const parsed = parseStudentNumber(code);
    if (!parsed) continue;
    max = Math.max(max, parsed.value);
  }
  const next = max + 1;
  if (next > 9999) {
    throw new Error("No student numbers left.");
  }
  return paddedStudentNumber(next);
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
