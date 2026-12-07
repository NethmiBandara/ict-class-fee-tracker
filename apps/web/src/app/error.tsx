"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-4 py-16">
      <div className="panel space-y-3 p-6">
        <h1
          className="text-2xl font-semibold"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          This page could not be loaded
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Check the Supabase project, then try again. The server variables are
          SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.
        </p>
        {error.digest ? (
          <p className="text-xs text-[var(--muted)]">Reference {error.digest}</p>
        ) : null}
        <button type="button" className="btn-primary" onClick={() => reset()}>
          Try again
        </button>
      </div>
    </div>
  );
}
