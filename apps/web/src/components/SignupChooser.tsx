"use client";

import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { ClassroomEntry } from "@/components/ClassroomEntry";

export function SignupChooser({ teacherExists }: { teacherExists: boolean }) {
  return (
    <div className="signup-card" data-kind="teacher">
      {teacherExists ? (
        <div className="signup-note">
          <h1
            className="text-3xl font-semibold tracking-tight"
            style={{ fontFamily: "var(--font-display), serif" }}
          >
            The teacher account is ready
          </h1>
          <p>
            Students do not make a password here. The teacher adds a name, and a new student gets the
            next number, like ICT001. Students already on IT001–IT035 keep those numbers.
          </p>
          <Link className="btn-student w-full py-3 text-center" href="/login/student">
            Student sign-in
          </Link>
        </div>
      ) : (
        <AuthForm mode="teacher" />
      )}

      <Link className="classroom-entry" href="/login/student">
        <span className="classroom-entry-pulse" aria-hidden="true" />
        <span className="classroom-entry-copy">
          <span className="classroom-entry-kicker">Student</span>
          <span className="classroom-entry-title">Sign in with your number</span>
          <span className="classroom-entry-note">Attendance history.</span>
        </span>
        <span className="classroom-entry-go" aria-hidden="true">
          Go
        </span>
      </Link>

      <p className="text-sm">
        <Link className="font-semibold text-[var(--accent-strong)] underline" href="/login">
          Teacher sign-in
        </Link>
      </p>
      <ClassroomEntry />
    </div>
  );
}
