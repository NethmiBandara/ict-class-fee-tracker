"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function RosterDate({ name, value }: { name: string; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <label className="text-sm font-medium">
      Class day
      <input
        className="field mt-1"
        type="date"
        value={value}
        onChange={(event) => {
          const next = new URLSearchParams(params);
          next.set(name, event.target.value);
          router.push(`${pathname}?${next.toString()}`);
        }}
      />
    </label>
  );
}
