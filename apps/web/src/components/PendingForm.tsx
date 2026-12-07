"use client";

import type { ActionResult } from "@ict/core";
import { useActionState } from "react";

export function PendingForm({
  action,
  submitLabel,
  tone = "primary",
  showSuccess = true,
  className,
  children,
}: {
  action: (state: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  tone?: "primary" | "ghost" | "danger";
  showSuccess?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const buttonClass =
    tone === "danger" ? "btn-danger" : tone === "ghost" ? "btn-ghost" : "btn-primary";

  return (
    <form action={formAction} className={className ?? "space-y-3"}>
      {children}
      <button className={buttonClass} type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </button>
      {state && !state.ok ? (
        <p className="text-sm font-medium text-[#9f3b2e]" role="alert">
          {state.error}
        </p>
      ) : null}
      {showSuccess && state?.ok ? (
        <p className="text-sm font-medium text-[var(--accent-strong)]" role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
