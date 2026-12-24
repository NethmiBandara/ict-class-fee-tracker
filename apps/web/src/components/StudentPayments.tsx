import { formatClassDate, formatLKR, formatPeriod } from "@ict/core";
import type { StudentPaymentCard } from "@/lib/student-record";

function paymentTitle(payment: StudentPaymentCard): string {
  if (payment.billingPeriod === "daily" && payment.dates[0]) {
    return formatClassDate(payment.dates[0]);
  }
  if (payment.billingPeriod === "monthly" && payment.slot > 0) {
    return `Fee month ${payment.slot}`;
  }
  return formatPeriod(`${payment.year}-${String(payment.month).padStart(2, "0")}`);
}

function paymentDetail(payment: StudentPaymentCard): string | null {
  if (payment.dates.length === 0) return null;
  if (payment.dates.length === 1) return formatClassDate(payment.dates[0] ?? "");
  return `${formatClassDate(payment.dates[0] ?? "")} – ${formatClassDate(payment.dates[payment.dates.length - 1] ?? "")}`;
}

export function StudentPayments({ payments }: { payments: StudentPaymentCard[] }) {
  return (
    <section className="student-panel student-panel-gold p-4">
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        Payments
      </h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">No payments yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {payments.map((payment) => {
            const detail = paymentDetail(payment);
            return (
              <li key={payment.id} className="student-pay-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{paymentTitle(payment)}</p>
                    {detail ? <p className="text-sm text-[var(--muted)]">{detail}</p> : null}
                    <p className="text-sm text-[var(--muted)]">
                      {payment.status === "paid" && payment.paidOn
                        ? `Paid ${formatClassDate(payment.paidOn)}`
                        : "Still due"}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold text-[var(--accent-strong)]">{formatLKR(payment.amountLkr)}</p>
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Attendance dates
                </p>
                {payment.dates.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--muted)]">No attendance dates on this payment.</p>
                ) : (
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {payment.dates.map((date) => (
                      <li key={date} className="student-date-chip">
                        {formatClassDate(date)}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
