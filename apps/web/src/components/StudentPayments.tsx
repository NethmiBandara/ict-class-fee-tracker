import { formatClassDate, formatLKR, formatPeriod } from "@ict/core";
import type { StudentPaymentCard } from "@/lib/student-record";

function monthTitle(payment: StudentPaymentCard): string {
  if (payment.billingPeriod === "daily" && payment.dates[0]) {
    return formatClassDate(payment.dates[0]);
  }
  const month = formatPeriod(`${payment.year}-${String(payment.month).padStart(2, "0")}`);
  if (payment.billingPeriod === "monthly" && payment.slot > 0) {
    return `${month} · Fee month ${payment.slot}`;
  }
  return month;
}

function monthDetail(payment: StudentPaymentCard): string | null {
  if (payment.dates.length === 0) return null;
  if (payment.dates.length === 1) return formatClassDate(payment.dates[0] ?? "");
  return `${formatClassDate(payment.dates[0] ?? "")} – ${formatClassDate(payment.dates[payment.dates.length - 1] ?? "")}`;
}

export function StudentPayments({ payments }: { payments: StudentPaymentCard[] }) {
  return (
    <section className="student-panel student-panel-gold p-4">
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        Months
      </h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">No class months yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {payments.map((payment) => {
            const detail = monthDetail(payment);
            const lines = payment.payments.length > 0
              ? payment.payments
              : [{
                  id: payment.id,
                  slot: payment.slot,
                  amountLkr: payment.amountLkr,
                  status: payment.status,
                  paidOn: payment.paidOn,
                  dates: payment.dates,
                }];
            const showFeeMonth = lines.length > 1;
            return (
              <li key={`${payment.year}-${payment.month}-${payment.slot}-${payment.id}`} className="student-pay-card">
                <p className="font-semibold">{monthTitle(payment)}</p>
                {detail ? <p className="text-sm text-[var(--muted)]">{detail}</p> : null}
                <ul className="mt-2 space-y-2">
                  {lines.map((line) => (
                    <li key={line.id} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-[var(--muted)]">
                          {showFeeMonth && line.slot > 0 ? `Fee month ${line.slot} · ` : ""}
                          {line.status === "paid" && line.paidOn
                            ? `Paid ${formatClassDate(line.paidOn)}`
                            : "Still due"}
                        </p>
                        {showFeeMonth && line.dates.length > 0 ? (
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            {line.dates.map((date) => formatClassDate(date)).join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <p className="shrink-0 font-semibold text-[var(--accent-strong)]">{formatLKR(line.amountLkr)}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Attendance
                </p>
                {payment.dates.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--muted)]">No attendance dates this month.</p>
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
