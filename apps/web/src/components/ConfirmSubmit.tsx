"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function ConfirmSubmit({
  action,
  message,
  label,
  className,
}: {
  action: (formData: FormData) => Promise<unknown>;
  message: string;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-1">
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!confirm(message)) return;
        const form = e.currentTarget.closest("form");
        if (!form) return;
        const fd = new FormData(form);
        startTransition(async () => {
          const result = (await action(fd)) as { ok?: boolean; error?: string } | void;
          if (result && result.ok === false) {
            setError(result.error || "That change was not saved.");
            return;
          }
          setError(null);
          router.refresh();
        });
      }}
    >
      {pending ? "…" : label}
    </button>
    {error ? <p className="max-w-xs text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
