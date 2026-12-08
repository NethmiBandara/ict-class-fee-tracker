"use client";

import type { ActionResult } from "@ict/core";
import { useActionState } from "react";
import { signInWithStudentNumber } from "@/lib/actions";

export function StudentNumberForm() {
  const [state, formAction, pending] = useActionState(signInWithStudentNumber, null as ActionResult | null);

  return (
    <form action={formAction} className="signup-fields space-y-4">
      <div>
        <h1
          className="text-3xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          Student number
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Type the number from class, like IT001. No password. You only see your own attendance.
        </p>
      </div>
      <label className="block text-sm font-semibold">
        Student number
        <input
          className="field mt-1 py-3 text-2xl font-semibold tracking-[0.12em] uppercase"
          name="studentCode"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="IT001"
          required
          minLength={5}
          maxLength={6}
        />
      </label>
      {state && !state.ok ? (
        <p className="rounded-xl bg-[var(--coral-soft)] px-3 py-2 text-sm text-[#9f3b2e]" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="btn-student w-full py-3" type="submit" disabled={pending}>
        {pending ? "Please wait…" : "See my attendance"}
      </button>
    </form>
  );
}
