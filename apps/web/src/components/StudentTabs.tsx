"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/student", label: "Attendance", id: "student-tab-attendance" },
  { href: "/student/details", label: "Details", id: "student-tab-details" },
] as const;

export function StudentTabs() {
  const pathname = usePathname();
  const details = pathname.startsWith("/student/details");

  return (
    <nav className="student-tabs" aria-label="Student pages">
      <span className="student-tab-glide" data-tab={details ? "details" : "attendance"} aria-hidden="true" />
      {TABS.map((tab) => {
        const active = tab.href === "/student/details" ? details : !details;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            id={tab.id}
            className="student-tab"
            data-active={active}
            aria-current={active ? "page" : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function StudentTabPanel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="student-tab-panel">
      {children}
    </div>
  );
}
