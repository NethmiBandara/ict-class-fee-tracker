export function formatLKR(amount: number): string {
  const value = Number(amount);
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatClassDate(iso: string): string {
  const date = calendarDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatLongDate(iso: string): string {
  const date = calendarDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function datesInPeriod(dates: readonly string[], period: string): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return [];
  const prefix = `${period}-`;
  return dates.filter((date) => date.startsWith(prefix));
}

export function formatPeriod(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
}

function calendarDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function todayInColombo(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function currentPeriod(now = new Date()): string {
  return todayInColombo(now).slice(0, 7);
}
