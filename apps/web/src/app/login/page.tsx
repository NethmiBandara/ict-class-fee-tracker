import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { ClassroomEntry } from "@/components/ClassroomEntry";
import { googleErrorMessage } from "@/lib/google-oauth";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const params = await searchParams;
  const nextPath = params.next ?? "";

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="panel space-y-6 p-6">
        <AuthForm mode="login" nextPath={nextPath} notice={googleErrorMessage(params.error)} />
        <ClassroomEntry />
        <p className="text-sm">
          <Link className="font-semibold text-[var(--accent-strong)] underline" href="/signup">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
