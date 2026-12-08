import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClassroomEntry } from "@/components/ClassroomEntry";
import { LoginChooser } from "@/components/LoginChooser";
import { googleErrorMessage } from "@/lib/google-oauth";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; account?: string }>;
}) {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const params = await searchParams;
  if (params.account === "student") redirect("/login/student");

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="panel space-y-6 p-6">
        <LoginChooser
          nextPath={params.next ?? ""}
          notice={googleErrorMessage(params.error)}
          initialAccount={params.account ?? "teacher"}
        />
        <p className="text-sm text-[var(--muted)]">
          Share{" "}
          <Link className="font-semibold text-[var(--accent-strong)] underline" href="/login/student">
            /login/student
          </Link>{" "}
          with the class. That page shows student login only. This page stays the teacher door:
          teacher login, student login, and the classroom.
        </p>
        <ClassroomEntry />
      </section>
    </main>
  );
}
