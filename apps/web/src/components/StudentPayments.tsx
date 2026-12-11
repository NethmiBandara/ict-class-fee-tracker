import { datesInPeriod, formatClassDate, formatLKR, formatPeriod } from "@ict/core";

export function StudentPayments({
  payments,
  presentDates,
}: {
  payments: { id: number; period: string; amountLkr: number; status: "due" | "paid"; paidOn: string | null }[];
  presentDates: string[];
}) {
  return (
    <section className="panel p-4">
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        Payments
      </h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">No payments yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {payments.map((payment) => {
            const covered = datesInPeriod(presentDates, payment.period);
            return (
              <li key={payment.id} className="rounded-xl border border-[var(--line)] px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{formatPeriod(payment.period)}</p>
                    <p className="text-sm text-[var(--muted)]">
                      {payment.status === "paid" && payment.paidOn
                        ? `Paid ${formatClassDate(payment.paidOn)}`
                        : "Still due"}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">{formatLKR(payment.amountLkr)}</p>
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Attendance dates
                </p>
                {covered.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--muted)]">No attendance dates in this month.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm">
                    {covered.map((date) => (
                      <li key={date}>{formatClassDate(date)}</li>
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
