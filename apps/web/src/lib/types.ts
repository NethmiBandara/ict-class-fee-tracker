export type {
  BillingPeriod,
  ClassHolidayRow,
  ClassRow,
  PaymentRow,
  StudentRow,
} from "@/lib/class-db";

export type {
  AnnualStats,
  ClassAnnualStat,
  ClassMonthlyStat,
  ClassWithCounts,
  MonthIncome,
  MonthlyStats,
  StudentAttendanceStat,
  StudentWithPayment,
} from "@/lib/queries";

export type { FeeSlot, StudentBilling } from "@/lib/class-billing";

export type ActionResult =
  | { ok: true; id?: number }
  | { ok: false; error: string };
