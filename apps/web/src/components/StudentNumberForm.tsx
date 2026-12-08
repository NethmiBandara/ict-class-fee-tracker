"use client";

import type { ActionResult } from "@ict/core";
import { useActionState } from "react";
import { signInWithStudentNumber } from "@/lib/actions";

export function StudentNumberForm({ featured = false }: { featured?: boolean }) {
  const [state, formAction, pending] = useActionState(signInWithStudentNumber, null as ActionResult | null);

  return (
    <form action={formAction} className={featured ? "student-login-form" : "signup-fields space-y-4"}>
      <input
        className={featured ? "student-login-input" : "field py-3 text-2xl font-semibold tracking-[0.12em] uppercase"}
        name="studentCode"
        aria-label="Student number"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="IT001"
        required
        minLength={5}
        maxLength={6}
      />
      {state && !state.ok ? (
        <p className="rounded-xl bg-[var(--coral-soft)] px-3 py-2 text-sm text-[#9f3b2e]" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className={featured ? "student-login-go" : "btn-student w-full py-3"} type="submit" disabled={pending}>
        {pending ? "Please wait…" : "Login"}
      </button>
    </form>
  );
}
