import { logoutAction } from "@/lib/auth/actions";

/** A real <form> POST, so logout works even before JavaScript loads. */
export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap text-muted transition hover:bg-background hover:text-foreground sm:px-3"
      >
        Log out
      </button>
    </form>
  );
}
