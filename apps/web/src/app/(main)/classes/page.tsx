import Link from "next/link";
import { ClassForm } from "@/components/ClassForm";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteClass, setClassActive } from "@/lib/class-actions";
import { billingPeriodLabel, feeUnit, formatLKR } from "@/lib/format";
import { listClasses } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const classes = await listClasses();
  const activeClasses = classes.filter((cls) => cls.active === 1);
  const inactiveClasses = classes.filter((cls) => cls.active !== 1);

  return (
    <div className="space-y-6">
      <section className="page-hero anim-fade-up">
        <p className="eyebrow">Classes</p>
        <h1
          className="mt-1 text-3xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          Classes & students
        </h1>
        <p className="mt-1 text-[var(--muted)]">
          Choose 4-week billing to charge every 4 class days, or monthly billing
          to charge once each calendar month. Existing daily classes stay on a
          per-day fee. Late payments can still be edited.
        </p>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="mb-1 font-semibold">Add class & students</h2>
        <p className="mb-3 text-sm text-[var(--muted)]">
          Enter class details and student names (one per line).
        </p>
        <ClassForm />
      </section>

      <section className="panel overflow-hidden">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="font-semibold">All classes</h2>
        </div>
        {activeClasses.length === 0 ? (
          <p className="px-4 py-8 text-sm text-[var(--muted)]">
            {inactiveClasses.length > 0
              ? "No active classes. Deactivated classes stay in the list below."
              : "No classes yet. Add your first ICT class above."}
          </p>
        ) : (
          <>
            <div className="mobile-card-list">
              {activeClasses.map((c) => (
                <article key={c.id} className="mobile-card">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/classes/${c.id}`}
                        className="text-base font-semibold hover:text-[var(--accent)]"
                      >
                        {c.name}
                      </Link>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {formatLKR(c.monthly_fee)} {feeUnit(c.billing_period)}
                        {" · "}
                        {c.active_count} active
                      </p>
                    </div>
                    <span
                      className={`badge ${
                        c.billing_period === "monthly" ? "badge-paid" : "badge-unpaid"
                      }`}
                    >
                      {billingPeriodLabel(c.billing_period)}
                    </span>
                  </div>
                  <div className="action-bar mt-3">
                    <Link href={`/classes/${c.id}`} className="btn-ghost">
                      Open
                    </Link>
                    <form>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="active" value="0" />
                      <ConfirmSubmit
                        action={setClassActive}
                        label="Deactivate"
                        message={`Deactivate "${c.name}"? It leaves the day-to-day lists. Students, attendance, and payments stay.`}
                        className="btn-ghost"
                      />
                    </form>
                    <form>
                      <input type="hidden" name="id" value={c.id} />
                      <ConfirmSubmit
                        action={deleteClass}
                        label="Delete"
                        message={`Delete class "${c.name}" and all its students/payments?`}
                        className="btn-danger"
                      />
                    </form>
                  </div>
                </article>
              ))}
            </div>

            <div className="desktop-table table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Billing</th>
                    <th>Fee</th>
                    <th>Students</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {activeClasses.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link
                          href={`/classes/${c.id}`}
                          className="font-medium hover:text-[var(--accent)]"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            c.billing_period === "monthly"
                              ? "badge-paid"
                              : "badge-unpaid"
                          }`}
                        >
                          {billingPeriodLabel(c.billing_period)}
                        </span>
                      </td>
                      <td>
                        {formatLKR(c.monthly_fee)}
                        <span className="text-xs text-[var(--muted)]">
                          {" "}
                          {feeUnit(c.billing_period)}
                        </span>
                      </td>
                      <td>
                        {c.active_count} active
                        {c.student_count !== c.active_count
                          ? ` / ${c.student_count} total`
                          : ""}
                      </td>
                      <td>
                        <div className="action-bar">
                          <Link href={`/classes/${c.id}`} className="btn-ghost">
                            Open
                          </Link>
                          <form>
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="active" value="0" />
                            <ConfirmSubmit
                              action={setClassActive}
                              label="Deactivate"
                              message={`Deactivate "${c.name}"? It leaves the day-to-day lists. Students, attendance, and payments stay.`}
                              className="btn-ghost"
                            />
                          </form>
                          <form>
                            <input type="hidden" name="id" value={c.id} />
                            <ConfirmSubmit
                              action={deleteClass}
                              label="Delete"
                              message={`Delete class "${c.name}" and all its students/payments?`}
                              className="btn-danger"
                            />
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {inactiveClasses.length > 0 ? (
        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="font-semibold">Deactivated</h2>
            <p className="text-sm text-[var(--muted)]">
              These stay in records. Students, attendance, and payments are kept.
            </p>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {inactiveClasses.map((cls) => (
              <li key={cls.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link href={`/classes/${cls.id}`} className="font-medium hover:text-[var(--accent)]">
                    {cls.name}
                  </Link>
                  <p className="text-sm text-[var(--muted)]">
                    {formatLKR(cls.monthly_fee)} {feeUnit(cls.billing_period)}
                    {" · "}
                    {cls.active_count} active students
                  </p>
                </div>
                <div className="action-bar">
                  <Link href={`/classes/${cls.id}`} className="btn-ghost">
                    Open
                  </Link>
                  <form>
                    <input type="hidden" name="id" value={cls.id} />
                    <input type="hidden" name="active" value="1" />
                    <ConfirmSubmit
                      action={setClassActive}
                      label="Activate"
                      message={`Activate "${cls.name}" again?`}
                      className="btn-ghost"
                    />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
