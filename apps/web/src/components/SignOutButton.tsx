import { signOut } from "@/lib/actions";

export function SignOutButton({
  next,
  label = "Sign out",
}: {
  next?: string;
  label?: string;
}) {
  return (
    <form action={signOut}>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <button className="btn-ghost" type="submit">
        {label}
      </button>
    </form>
  );
}
