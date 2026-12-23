import { cn } from "@/lib/utils";
import type { ProjectColor } from "@/lib/project-rules";

const COLORS: Record<ProjectColor, string> = {
  gray: "bg-project-gray",
  red: "bg-project-red",
  orange: "bg-project-orange",
  yellow: "bg-project-yellow",
  green: "bg-project-green",
  teal: "bg-project-teal",
  blue: "bg-project-blue",
  purple: "bg-project-purple",
  pink: "bg-project-pink",
};

/** Decoration only: a Project's name is always next to it. */
export function ProjectDot({
  color,
  className,
}: {
  color: ProjectColor;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("size-2.5 shrink-0 rounded-full", COLORS[color], className)}
    />
  );
}
