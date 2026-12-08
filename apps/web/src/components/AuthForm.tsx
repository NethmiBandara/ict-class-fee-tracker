"use client";

import type { ActionResult } from "@ict/core";
import { useActionState } from "react";
import { signIn, signUp } from "@/lib/actions";

export function AuthForm({
  mode,
  nextPath = "",
}: {
  mode: "login" | "student" | "teacher";
  nextPath?: string;
}) {
  const action = mode === "login" ? signIn : signUp;
  const [state, formAction, pending] = useActionState(action, null as ActionResult | null);
  const title =
    mode === "login" ? "Sign in" : mode === "teacher" ? "Create the teacher account" : "Create your student account";

  const submitClass =
    mode === "teacher" ? "btn-teacher" : mode === "student" ? "btn-student" : "btn-primary";

  return (
    <form action={formAction} className="signup-fields space-y-4" data-kind={mode}>
      <div>
        <h1
          className="text-3xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          {title}
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {mode === "teacher"
            ? "The first account runs the class. Students each get their own login after this."
            : mode === "student"
              ? "Use your student ID, display name, email, and a password. Nothing else is stored."
              : "Teachers and students use the same sign-in. You will land in your own area."}
        </p>
      </div>

      {mode !== "login" ? <input type="hidden" name="account" value={mode} /> : null}
      {mode === "login" ? <input type="hidden" name="next" value={nextPath} /> : null}

      {mode !== "login" ? (
        <label className="block text-sm font-semibold">
          Display name
          <input className="field mt-1" name="displayName" autoComplete="name" required minLength={2} maxLength={80} />
        </label>
      ) : null}

      {mode === "student" ? (
        <label className="block text-sm font-semibold">
          Student ID
          <input
            className="field mt-1 uppercase"
            name="studentCode"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            minLength={2}
            maxLength={32}
            placeholder="ICT-01"
          />
        </label>
      ) : null}

      <label className="block text-sm font-semibold">
        Email
        <input className="field mt-1" name="email" type="email" autoComplete="username" required />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          className="field mt-1"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "login" ? 1 : 8}
        />
      </label>

      {state && !state.ok ? (
        <p className="rounded-xl bg-[var(--coral-soft)] px-3 py-2 text-sm text-[#9f3b2e]" role="alert">
          {state.error}
        </p>
      ) : null}

      <button className={`${submitClass} w-full py-3`} type="submit" disabled={pending}>
        {pending
          ? "Please wait…"
          : mode === "login"
            ? "Sign in"
            : mode === "teacher"
              ? "Create teacher account"
              : "Create student account"}
      </button>
    </form>
  );
}
