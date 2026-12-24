import { displayStudentNumber } from "@ict/core";
import Link from "next/link";

export function StudentName({
  id,
  name,
  href,
  code,
}: {
  id: number | string;
  name: string;
  href?: string;
  code?: string | null;
}) {
  const content = (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="student-id">{displayStudentNumber(code || id)}</span>
      <span className="font-medium">{name}</span>
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} className="hover:text-[var(--accent)]">
      {content}
    </Link>
  );
}
