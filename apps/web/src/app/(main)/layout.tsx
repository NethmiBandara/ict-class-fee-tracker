import { redirect } from "next/navigation";
import { Nav } from "@/components/Nav";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "teacher") redirect("/login");

  return (
    <>
      <Nav userName={viewer.displayName || viewer.email} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </>
  );
}
