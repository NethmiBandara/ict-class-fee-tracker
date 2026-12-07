"use client";

import type { CheckInResult } from "@ict/core";
import { useActionState } from "react";
import { studentCheckIn } from "@/lib/actions";

export function StudentCheckIn() {
  const [state, formAction, pending] = useActionState(
    studentCheckIn,
    null as CheckInResult | null,
  );

  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="own-student-id">
        Your student ID
      </label>
      <input
        id="own-student-id"
        name="studentCode"
        className="field py-3 text-2xl tracking-wide"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="Type your ID"
        required
      />
      <p className="text-sm text-[var(--muted)]">
        The ID has to belong to this account. Checking in today still counts if
        the teacher has not opened the day.
      </p>
      <button className="btn-primary w-full py-3 text-base" type="submit" disabled={pending}>
        {pending ? "Checking in…" : "Check in"}
      </button>
      {state?.ok ? (
        <p className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--accent-strong)]" role="status">
          Present today, {state.displayName}.
        </p>
      ) : null}
      {state && !state.ok ? (
        <p className="rounded-xl bg-[var(--coral-soft)] px-3 py-2 text-sm font-medium text-[#9f3b2e]" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
