import { cn } from "@/lib/utils";

/** The first letters of someone's first and last name. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words[0], words.at(-1)!] : words;
  return ends.map((word) => (Array.from(word)[0] ?? "").toUpperCase()).join("");
}

/** Someone's initials in a circle. Their full name is there to hear and hover. */
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      title={name}
      className={cn(
        "inline-grid size-5 shrink-0 place-items-center rounded-full bg-accent text-[0.625rem] leading-none font-semibold text-foreground",
        className,
      )}
    >
      {/* Not text, so that copying a Task doesn't include it. */}
      <span
        aria-hidden
        data-initials={initials(name)}
        className="before:content-[attr(data-initials)]"
      />
      <span className="sr-only">{name}</span>
    </span>
  );
}
