import type { Metadata } from "next";
import { teacherAccountExists } from "@ict/core/server";
import { SignupChooser } from "@/components/SignupChooser";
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

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-12">
      <section className="panel p-6">
        <SignupChooser teacherExists={teacherExists} initialAccount={params.account} />
      </section>
    </main>
  );
}
