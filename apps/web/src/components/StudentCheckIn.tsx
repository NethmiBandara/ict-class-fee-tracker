"use client";

import type { CheckInResult } from "@ict/core";
import { useActionState } from "react";
import { classroomCheckIn } from "@/lib/actions";

export function StudentCheckIn({ code }: { code: string }) {
  const [state, formAction, pending] = useActionState(classroomCheckIn, null as CheckInResult | null);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="studentCode" value={code} />
      <p className="text-sm text-[var(--muted)]">
        This marks {code} present for today. No password.
      </p>
      <button className="btn-student w-full py-3 text-base" type="submit" disabled={pending}>
        {pending ? "Checking in…" : "I'm here today"}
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
