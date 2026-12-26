import type { ReactNode } from "react";

/** Shows bold text and lists from the assistant. Everything else, including links and HTML, stays plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/).map((piece, index) =>
    piece.startsWith("**") && piece.endsWith("**") && piece.length > 4 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: pieces are derived from static text
      <strong key={index}>{piece.slice(2, -2)}</strong>
    ) : (
      piece
    ),
  );
}

export function AssistantText({ text }: Readonly<{ text: string }>) {
  const lines = text.split("\n").filter((line) => line.trim());
  return (
    <div className="flex flex-col gap-2">
      {lines.map((line, index) => {
        const bullet = /^\s*(?:[-*•]|(\d+)\.)\s+(.*)$/.exec(line);
        const heading = /^#{1,6}\s+(.*)$/.exec(line);
        return bullet ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are derived from static text
          <div key={index} className="flex gap-2 pl-2">
            <span aria-hidden={!bullet[1]}>{bullet[1] ? `${bullet[1]}.` : "•"}</span>
            <span>{inline(bullet[2])}</span>
          </div>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are derived from static text
          <p key={index} className={heading ? "font-medium" : undefined}>
            {inline(heading ? heading[1] : line)}
          </p>
        );
      })}
    </div>
  );
}
