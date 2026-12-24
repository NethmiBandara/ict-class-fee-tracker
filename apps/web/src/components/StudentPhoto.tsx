"use client";

import type { ActionResult } from "@ict/core";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { uploadStudentPhoto } from "@/lib/actions";

export function StudentPhoto({
  name,
  photoUrl,
}: {
  name: string;
  photoUrl: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <form
      className="student-photo-card"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const body = new FormData(form);
        startTransition(async () => {
          const result = await uploadStudentPhoto(body);
          setMessage(result);
          if (result.ok) {
            form.reset();
            router.refresh();
          }
        });
      }}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="student-photo-face" src={photoUrl} alt="" />
      ) : (
        <span className="student-photo-face student-photo-empty" aria-hidden>
          {initial}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{photoUrl ? "Your photo" : "Add your photo"}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          JPG, PNG, or WebP, under 2 MB. It shows on your page and when you check in at class.
        </p>
        <input
          className="mt-3 block w-full text-sm"
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
          required
        />
        <button className="btn-student mt-3 px-4 py-2" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save photo"}
        </button>
        {message ? (
          <p
            className={`mt-2 text-sm ${message.ok ? "text-[var(--accent-strong)]" : "text-[#9f3b2e]"}`}
            role={message.ok ? "status" : "alert"}
          >
            {message.ok ? message.message : message.error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
