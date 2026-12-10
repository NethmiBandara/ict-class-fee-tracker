export function CheckInHello({
  name,
  photoUrl,
  note,
}: {
  name: string;
  photoUrl: string | null;
  note: string;
}) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <div className="checkin-hello" role="status">
      {photoUrl ? (
        // The photo host is the project's Supabase URL, so next/image remote patterns are not fixed here.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="checkin-photo" src={photoUrl} alt="" />
      ) : (
        <span className="checkin-photo checkin-photo-empty" aria-hidden>
          {initial}
        </span>
      )}
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-[var(--accent-strong)]">
        You are here
      </p>
      <p
        className="text-4xl font-semibold tracking-tight sm:text-5xl"
        style={{ fontFamily: "var(--font-display), serif" }}
      >
        {name}
      </p>
      <p className="max-w-sm text-lg text-[var(--ink)]">{note}</p>
    </div>
  );
}
