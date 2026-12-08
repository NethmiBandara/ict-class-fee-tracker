import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
      </section>
    </main>
  );
}
