import type { Metadata } from "next";
import { ClassroomBoard } from "@/components/ClassroomBoard";
import { SignOutButton } from "@/components/SignOutButton";
import { getViewer } from "@/lib/auth";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Classroom" };

export default async function ClassroomPage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();

  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-4 py-8">
      {viewer?.role === "teacher" ? (
        <div className="mb-6 rounded-2xl bg-[var(--gold-soft)] px-4 py-3 text-sm">
          <p className="font-semibold">You are signed in as the teacher on this browser.</p>
          <p className="mt-1 text-[var(--muted)]">
            Sign out before leaving this screen with the class.
          </p>
          <div className="mt-3">
            <SignOutButton next="/classroom" label="Sign out" />
          </div>
        </div>
      ) : null}
      <ClassroomBoard />
    </main>
  );
}
