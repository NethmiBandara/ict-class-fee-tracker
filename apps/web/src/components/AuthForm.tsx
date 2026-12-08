"use client";

import type { ActionResult } from "@ict/core";
import { useActionState } from "react";
import { signIn, signUp } from "@/lib/actions";

function GoogleMark() {
  return (
    <svg className="auth-google-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.4 38.4 44 34 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

export function AuthForm({
  mode,
  nextPath = "",
  notice,
}: {
  mode: "login" | "student" | "teacher";
  nextPath?: string;
  notice?: string;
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
              : "Use the email and password you already use for this class. You will land in your own area."}
        </p>
      </div>

      {mode === "login" ? (
        <>
          <a className="auth-google" href={`/api/auth/google?next=${encodeURIComponent(nextPath || "/")}`}>
            <GoogleMark />
            Continue with Google
          </a>
          <div className="auth-divider" aria-hidden="true">
            <span>or</span>
          </div>
        </>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-[var(--coral-soft)] px-3 py-2 text-sm text-[#9f3b2e]" role="alert">
          {notice}
        </p>
      ) : null}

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
