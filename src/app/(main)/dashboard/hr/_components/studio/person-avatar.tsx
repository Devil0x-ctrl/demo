import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils";

const TINTS = 6;

/** Initials on a quiet colour that is always the same for the same person. */
export function PersonAvatar({ id, name }: Readonly<{ id: string; name: string }>) {
  let sum = 0;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return (
    <Avatar aria-hidden="true" data-tint={sum % TINTS}>
      <AvatarFallback>{getInitials(name)}</AvatarFallback>
    </Avatar>
  );
}
