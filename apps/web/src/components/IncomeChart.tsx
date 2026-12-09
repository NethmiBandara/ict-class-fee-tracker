import { formatLKR, SHORT_MONTHS } from "@/lib/format";
import type { MonthIncome } from "@/lib/queries";

function shortAmount(amount: number): string {
  if (amount >= 100000) return `${Math.round(amount / 1000)}k`;
  if (amount >= 1000) return `${Math.round(amount / 100) / 10}k`;
  return String(amount);
}

export function IncomeChart({ months }: { months: MonthIncome[] }) {
  const max = Math.max(...months.map((m) => m.income), 1);
  const withIncome = months.filter((month) => month.income > 0);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-1">
        <div className="flex h-52 items-end gap-1 sm:h-56 sm:gap-2.5">
          {months.map((month, index) => {
            const height = Math.max((month.income / max) * 100, month.income > 0 ? 8 : 2);
            return (
              <div
                key={month.month}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                style={{ animationDelay: `${index * 45}ms` }}
              >
                <span className="text-[10px] font-semibold text-[var(--ink)]">
                  {month.income > 0 ? shortAmount(month.income) : ""}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="chart-bar mx-auto w-full max-w-10 rounded-t-lg"
                    style={{ height: `${height}%` }}
                    title={`${SHORT_MONTHS[month.month - 1]}: ${formatLKR(month.income)}`}
                  />
                </div>
                <span className="text-[10px] font-medium text-[var(--muted)] sm:text-xs">
                  {SHORT_MONTHS[month.month - 1]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {withIncome.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:hidden">
          {withIncome.map((month) => (
            <li key={month.month} className="rounded-lg bg-[var(--surface)] px-3 py-2">
              <p className="text-xs text-[var(--muted)]">{SHORT_MONTHS[month.month - 1]}</p>
              <p className="font-semibold">{formatLKR(month.income)}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function BarChart({
  rows,
}: {
  rows: { key: string; label: string; value: number; hint?: string }[];
}) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  if (rows.length === 0) {
    return <p className="text-sm text-[var(--muted)]">Nothing to chart yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="mb-1 flex flex-col gap-0.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <span className="font-medium">{row.label}</span>
            <span className="font-semibold">{row.hint ?? formatLKR(row.value)}</span>
          </div>
          <div className="chart-track">
            <div className="chart-fill" style={{ width: `${Math.max((row.value / max) * 100, row.value > 0 ? 4 : 0)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
