import Link from "next/link";

export function ClassroomEntry() {
  return (
    <Link href="/classroom" className="classroom-entry">
      <span className="classroom-entry-pulse" aria-hidden="true" />
      <span className="classroom-entry-copy">
        <span className="classroom-entry-kicker">Shared screen</span>
        <span className="classroom-entry-title">Open the classroom</span>
        <span className="classroom-entry-note">A student ID marks attendance here.</span>
      </span>
      <span className="classroom-entry-go" aria-hidden="true">
        Go
      </span>
    </Link>
  );
}
