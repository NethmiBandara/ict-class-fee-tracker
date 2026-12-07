import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { SetupGate } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HomePage() {
  const blocked = await SetupGate();
  if (blocked) return blocked;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  redirect(viewer.role === "teacher" ? "/teacher" : "/student");
}
