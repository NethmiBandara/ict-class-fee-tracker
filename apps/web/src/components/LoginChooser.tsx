"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { ClassroomEntry } from "@/components/ClassroomEntry";
import { StudentNumberForm } from "@/components/StudentNumberForm";

type AccountKind = "teacher" | "student";

function initialKind(initialAccount?: string, nextPath?: string): AccountKind {
  if (initialAccount === "teacher") return "teacher";
  if (initialAccount === "student" || nextPath === "/student") return "student";
  return "student";
}

export function LoginChooser({
  nextPath = "",
  notice,
  initialAccount,
}: {
  nextPath?: string;
  notice?: string;
  initialAccount?: string;
}) {
  const [kind, setKind] = useState<AccountKind>(() => initialKind(initialAccount, nextPath));

  function onTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next: AccountKind = kind === "teacher" ? "student" : "teacher";
    setKind(next);
    document.getElementById(next === "teacher" ? "login-tab-teacher" : "login-tab-student")?.focus();
  }

  return (
    <div className="signup-card" data-kind={kind}>
      <div className="signup-tabs" role="tablist" aria-label="Who is signing in" onKeyDown={onTabKeyDown}>
        <span className="signup-glide" data-kind={kind} aria-hidden="true" />
        <button
          type="button"
          role="tab"
          id="login-tab-teacher"
          className="signup-tab"
          data-kind="teacher"
          data-active={kind === "teacher"}
          aria-selected={kind === "teacher"}
          aria-controls="login-panel"
          tabIndex={kind === "teacher" ? 0 : -1}
          onClick={() => setKind("teacher")}
        >
          <span className="signup-tab-mark" aria-hidden="true" />
          <span className="signup-tab-title">Teacher</span>
        </button>
        <button
          type="button"
          role="tab"
          id="login-tab-student"
          className="signup-tab"
          data-kind="student"
          data-active={kind === "student"}
          aria-selected={kind === "student"}
          aria-controls="login-panel"
          tabIndex={kind === "student" ? 0 : -1}
          onClick={() => setKind("student")}
        >
          <span className="signup-tab-mark" aria-hidden="true" />
          <span className="signup-tab-title">Student</span>
        </button>
      </div>

      <div
        key={kind}
        role="tabpanel"
        id="login-panel"
        aria-labelledby={kind === "teacher" ? "login-tab-teacher" : "login-tab-student"}
        className="signup-panel"
      >
        {kind === "teacher" ? (
          <AuthForm mode="login" nextPath={nextPath} notice={notice} />
        ) : (
          <StudentNumberForm />
        )}
      </div>

      {kind === "teacher" ? (
        <>
          <p className="text-sm text-[var(--muted)]">
            Share{" "}
            <Link className="font-semibold text-[var(--accent-strong)] underline" href="/login/student">
              /login/student
            </Link>{" "}
            with the class. Students who open it only see their login.
          </p>
          <ClassroomEntry />
          <p className="text-sm text-[var(--muted)]">
            <Link className="font-semibold text-[var(--accent-strong)] underline" href="/signup">
              Create the teacher account
            </Link>
          </p>
        </>
      ) : null}
    </div>
  );
}
