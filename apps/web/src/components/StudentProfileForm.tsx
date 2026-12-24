"use client";

import type { ActionResult } from "@ict/core";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { updateOwnStudentDetails } from "@/lib/actions";

export function StudentProfileForm({
  name,
  phones,
  school,
}: {
  name: string;
  phones: string[];
  school: string | null;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateOwnStudentDetails, null as ActionResult | null);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [router, state]);

  return (
    <section className="student-panel student-panel-sky p-4">
      <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>
        Your details
      </h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Update your name, phone numbers, and school. You can add more than one phone number.
      </p>
      <form action={formAction} className="mt-3 grid gap-3">
        <label className="text-sm font-medium">
          Name
          <input className="field mt-1" name="name" defaultValue={name} required minLength={2} maxLength={80} />
        </label>
        <label className="text-sm font-medium">
          Phone numbers
          <textarea
            className="field mt-1 min-h-20"
            name="phones"
            defaultValue={phones.join("\n")}
            placeholder={"0771234567\n0710001111"}
          />
        </label>
        <label className="text-sm font-medium">
          School
          <input className="field mt-1" name="school" defaultValue={school ?? ""} maxLength={80} />
        </label>
        <button className="btn-student w-full py-2.5" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </button>
        {state ? (
          <p
            className={`text-sm ${state.ok ? "text-[var(--accent-strong)]" : "text-[#9f3b2e]"}`}
            role={state.ok ? "status" : "alert"}
          >
            {state.ok ? state.message : state.error}
          </p>
        ) : null}
      </form>
    </section>
  );
}
