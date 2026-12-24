"use client";

import type { ActionResult } from "@ict/core";
import { useActionState, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { signInWithStudentNumber } from "@/lib/actions";

const DRAFT_KEY = "ict-student-number";

function cleanStudentNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function StudentNumberForm({ featured = false }: { featured?: boolean }) {
  const [state, formAction, pending] = useActionState(signInWithStudentNumber, null as ActionResult | null);
  const [number, setNumber] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem(DRAFT_KEY);
    if (saved) setNumber(saved);
  }, []);

  return (
    <form
      action={formAction}
      className={featured ? "student-login-form" : "signup-fields space-y-4"}
      onSubmitCapture={(event) => {
        const input = event.currentTarget.elements.namedItem("studentCode");
        if (!(input instanceof HTMLInputElement)) return;
        const next = cleanStudentNumber(input.value);
        sessionStorage.setItem(DRAFT_KEY, next);
        flushSync(() => setNumber(next));
        input.value = next;
      }}
    >
      <input
        className={featured ? "student-login-input" : "field py-3 text-2xl font-semibold tracking-[0.12em] uppercase"}
        name="studentCode"
        aria-label="Student number"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        placeholder="ICT001"
        value={number}
        onChange={(event) => {
          const next = event.target.value;
          setNumber(next);
          sessionStorage.setItem(DRAFT_KEY, next);
        }}
        required
        minLength={3}
        maxLength={12}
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
