export function SetupState({
  kind,
  host,
}: {
  kind: "unconfigured" | "missing-migration" | "unreachable";
  host?: string | null;
}) {
  const title =
    kind === "unconfigured"
      ? "Connect Supabase"
      : kind === "missing-migration"
        ? "Run the database migration"
        : "Supabase could not be reached";

  return (
    <main className="mx-auto flex min-h-full w-full max-w-xl flex-col justify-center px-4 py-16">
      <section className="panel space-y-4 p-6 sm:p-8">
        <p className="eyebrow">Setup</p>
        <h1
          className="text-3xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-display), serif" }}
        >
          {title}
        </h1>
        {kind === "unconfigured" ? (
          <>
            <p className="text-[var(--muted)]">
              Attendance, holidays, and fees stay in Supabase. This server does
              not have the connection settings yet, so the class is not loaded.
            </p>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
              <li>Create a project at supabase.com.</li>
              <li>
                Open the SQL editor and run{" "}
                <code>supabase/migrations/20261207120000_tuition.sql</code>.
              </li>
              <li>
                In Authentication → Sign In / Providers → Email, turn off
                Confirm email.
              </li>
              <li>
                Copy the project URL, the anon key, and the service role key
                into <code>.env.local</code> in the repo root.
              </li>
            </ol>
            <ul className="space-y-1 rounded-xl bg-[var(--surface)] p-4 font-mono text-sm">
              <li>SUPABASE_URL</li>
              <li>SUPABASE_ANON_KEY</li>
              <li>SUPABASE_SERVICE_ROLE_KEY</li>
            </ul>
            <p className="text-sm text-[var(--muted)]">
              Keep all three on the server. Do not prefix them with NEXT_PUBLIC_
              or VITE_. Restart the app after saving the file.
            </p>
          </>
        ) : null}
        {kind === "missing-migration" ? (
          <p className="text-[var(--muted)]">
            Supabase answered, but the tuition tables are not there yet. In the
            Supabase SQL editor, run{" "}
            <code>supabase/migrations/20261207120000_tuition.sql</code>, then
            reload this page.
            {host ? ` Project host: ${host}.` : ""}
          </p>
        ) : null}
        {kind === "unreachable" ? (
          <p className="text-[var(--muted)]">
            The three server variables are set, but the app could not reach
            Supabase. Check the project URL and both keys, and confirm the
            project is not paused.
            {host ? ` Project host: ${host}.` : ""}
          </p>
        ) : null}
      </section>
    </main>
  );
}
