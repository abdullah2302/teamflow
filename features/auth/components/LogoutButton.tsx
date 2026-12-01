import { cn } from "@/lib/cn";

import { signOut } from "../actions";

// A real <form> with a Server Action: logging out is a POST, so it cannot be triggered by a link or an image.
export function LogoutButton({
  className,
  children = "Log out",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <form action={signOut}>
      <button type="submit" className={cn("cursor-pointer", className)}>
        {children}
      </button>
    </form>
  );
}
