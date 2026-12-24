import type { Metadata } from "next";
import { StudentPhoto } from "@/components/StudentPhoto";
import { StudentProfileForm } from "@/components/StudentProfileForm";
import { loadSignedInStudent } from "@/lib/student-page";
import { loadStudentPhoto } from "@/lib/student-photo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = { title: "Your details" };

export default async function StudentDetailsPage() {
  const session = await loadSignedInStudent();
  if (session.kind === "blocked") return session.blocked;
  if (!session.loaded.ok) return null;

  const loaded = session.loaded;
  const photoUrl = await loadStudentPhoto(loaded.studentCode);

  return (
    <div className="flex flex-col gap-5">
      <StudentPhoto name={loaded.displayName} photoUrl={photoUrl} />
      <StudentProfileForm name={loaded.displayName} phones={loaded.phones} school={loaded.school} />
    </div>
  );
}
