"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { ClassroomEntry } from "@/components/ClassroomEntry";

type AccountKind = "teacher" | "student";

function initialKind(teacherExists: boolean, initialAccount?: string): AccountKind {
  if (initialAccount === "student") return "student";
  if (initialAccount === "teacher") return "teacher";
  return teacherExists ? "student" : "teacher";
}

export function SignupChooser({
  teacherExists,
  initialAccount,
}: {
  teacherExists: boolean;
  initialAccount?: string;
}) {
  const [kind, setKind] = useState<AccountKind>(() => initialKind(teacherExists, initialAccount));

  function onTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next: AccountKind = kind === "teacher" ? "student" : "teacher";
    setKind(next);
    document.getElementById(next === "teacher" ? "signup-tab-teacher" : "signup-tab-student")?.focus();
  }

  return (
    <div className="signup-card" data-kind={kind}>
      <div className="signup-tabs" role="tablist" aria-label="Account type" onKeyDown={onTabKeyDown}>
        <span className="signup-glide" data-kind={kind} aria-hidden="true" />
        <button
          type="button"
          role="tab"
          id="signup-tab-teacher"
          className="signup-tab"
          data-kind="teacher"
          data-active={kind === "teacher"}
          aria-selected={kind === "teacher"}
          aria-controls="signup-panel"
          tabIndex={kind === "teacher" ? 0 : -1}
          onClick={() => setKind("teacher")}
        >
          <span className="signup-tab-mark" aria-hidden="true" />
          <span>
            <span className="signup-tab-kicker">Teacher</span>
            <span className="signup-tab-title">Run the class</span>
          </span>
        </button>
        <button
          type="button"
          role="tab"
          id="signup-tab-student"
          className="signup-tab"
          data-kind="student"
          data-active={kind === "student"}
          aria-selected={kind === "student"}
          aria-controls="signup-panel"
          tabIndex={kind === "student" ? 0 : -1}
          onClick={() => setKind("student")}
        >
          <span className="signup-tab-mark" aria-hidden="true" />
          <span>
            <span className="signup-tab-kicker">Student</span>
            <span className="signup-tab-title">Join with an ID</span>
          </span>
        </button>
      </div>

      <div
        key={kind}
        role="tabpanel"
        id="signup-panel"
        aria-labelledby={kind === "teacher" ? "signup-tab-teacher" : "signup-tab-student"}
        className="signup-panel"
      >
        {kind === "teacher" && teacherExists ? (
          <div className="signup-note">
            <h1
              className="text-3xl font-semibold tracking-tight"
              style={{ fontFamily: "var(--font-display), serif" }}
            >
              The teacher account is ready
            </h1>
            <p>
              Only one teacher runs the class. Students each get their own login, with a student ID,
              display name, email, and password.
            </p>
            <button type="button" className="btn-student w-full py-3" onClick={() => setKind("student")}>
              Create a student account
            </button>
          </div>
        ) : (
          <AuthForm mode={kind} />
        )}
      </div>

      <p className="text-sm">
        <Link className="font-semibold text-[var(--accent-strong)] underline" href="/login">
          Already have an account? Sign in
        </Link>
      </p>
      <ClassroomEntry />
    </div>
  );
}
