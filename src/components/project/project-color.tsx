import { cn } from "@/lib/utils";
import type { ProjectColor } from "@/lib/project-rules";

const COLORS: Record<ProjectColor, string> = {
  gray: "bg-neutral-500",
  red: "bg-red-500",
  orange: "bg-orange-500",
  yellow: "bg-yellow-500",
  green: "bg-green-600",
  teal: "bg-teal-500",
  blue: "bg-blue-500",
  purple: "bg-purple-500",
  pink: "bg-pink-500",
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
