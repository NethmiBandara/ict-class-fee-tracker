"use client";

import type { CheckInResult } from "@ict/core";
import { useActionState, useEffect, useRef, useState } from "react";
import { classroomCheckIn } from "@/lib/actions";

function colomboHeading(now: Date): string {
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: "Asia/Colombo",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
}

export function ClassroomBoard() {
  const [state, formAction, pending] = useActionState(
    classroomCheckIn,
    null as CheckInResult | null,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [heading, setHeading] = useState("");

  useEffect(() => {
    const update = () => setHeading(colomboHeading(new Date()));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!state?.ok || !inputRef.current) return;
    inputRef.current.value = "";
    inputRef.current.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-6">
      <div className="text-center">
        <p className="eyebrow">Classroom</p>
        <h1
          className="mt-3 text-5xl font-semibold tracking-tight sm:text-6xl"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          Mark present
        </h1>
        <p className="mt-3 text-xl text-[var(--muted)] sm:text-2xl">
          {heading || "Today"} · Enter your number, like IT001 or ICT001
        </p>
      </div>

      <input
        ref={inputRef}
        name="studentCode"
        className="classroom-input"
        aria-label="Student number"
        placeholder="IT001"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        required
      />

      <button className="btn-primary w-full py-4 text-2xl" type="submit" disabled={pending}>
        {pending ? "Checking…" : "I'm here"}
      </button>

      <div aria-live="polite" className="min-h-28">
        {state?.ok ? (
          <div className="rounded-3xl bg-[var(--accent-soft)] px-6 py-8 text-center">
            <p className="text-lg font-bold uppercase tracking-wide text-[var(--accent-strong)]">
              Present
            </p>
            <p
              className="mt-2 text-4xl font-semibold sm:text-5xl"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              {state.displayName}
            </p>
          </div>
        ) : null}
        {state && !state.ok ? (
          <div className="rounded-3xl bg-[var(--coral-soft)] px-6 py-8 text-center" role="alert">
            <p className="text-3xl font-semibold text-[#9f3b2e] sm:text-4xl">{state.error}</p>
          </div>
        ) : null}
      </div>
    </form>
  );
}
