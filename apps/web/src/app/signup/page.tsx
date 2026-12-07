import type { Metadata } from "next";
import Link from "next/link";
import { teacherAccountExists } from "@ict/core/server";
import { AuthForm } from "@/components/AuthForm";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const teacherExists = await teacherAccountExists();
  const params = await searchParams;
  const mode = !teacherExists && params.account !== "student" ? "teacher" : "student";

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="panel space-y-6 p-6">
        <AuthForm mode={mode} />
        <div className="space-y-2 text-sm">
          {mode === "teacher" ? (
            <p>
              <Link className="font-semibold text-[var(--accent-strong)] underline" href="/signup?account=student">
                Register a student instead
              </Link>
            </p>
          ) : null}
          {mode === "student" && !teacherExists ? (
            <p>
              <Link className="font-semibold text-[var(--accent-strong)] underline" href="/signup">
                Create the teacher account
              </Link>
            </p>
          ) : null}
          <p>
            <Link className="font-semibold text-[var(--accent-strong)] underline" href="/login">
              Already have an account? Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
