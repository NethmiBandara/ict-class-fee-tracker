"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteStudent, updateStudent } from "@/lib/class-actions";

export function StudentEditor({
  student,
  classes,
}: {
  student: {
    id: number;
    class_id: number;
    name: string;
    phone: string | null;
    active: number;
  };
  classes: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-[var(--accent-strong)]">
        Edit
      </summary>
      <form
        className="mt-3 grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const fd = new FormData(event.currentTarget);
          startTransition(async () => {
            const result = await updateStudent(fd);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setError(null);
            router.refresh();
          });
        }}
      >
        <input type="hidden" name="id" value={student.id} />
        <label className="text-sm font-medium">
          Name
          <input className="field mt-1" name="name" defaultValue={student.name} required />
        </label>
        <label className="text-sm font-medium">
          Phone
          <input className="field mt-1" name="phone" defaultValue={student.phone ?? ""} />
        </label>
        <label className="text-sm font-medium">
          Class
          <select className="field mt-1" name="class_id" defaultValue={student.class_id}>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" value="1" defaultChecked={student.active === 1} />
          Active
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save student"}
          </button>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </form>
      <form className="mt-3">
        <input type="hidden" name="id" value={student.id} />
        <input type="hidden" name="class_id" value={student.class_id} />
        <ConfirmSubmit
          action={deleteStudent}
          label="Remove student"
          message={`Remove ${student.name}? Attendance and payment rows stay in place. A student who already has those rows is kept and can be marked inactive instead.`}
          className="btn-danger"
        />
      </form>
    </details>
  );
}
