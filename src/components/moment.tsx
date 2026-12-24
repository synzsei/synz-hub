"use client";

import { dayAt, formatDay } from "@/lib/days";
import { useToday } from "@/lib/use-today";

/** When something happened, where the viewer is, such as "Jan 5, 2:30 PM". */
export function Moment({ at }: { at: string }) {
  // The server doesn't know the viewer's timezone, so it leaves this empty.
  const today = useToday();
  const moment = new Date(at);

  return (
    <time dateTime={at} className="whitespace-nowrap text-muted-foreground">
      {today &&
        `${formatDay(dayAt(moment), today)}, ${moment.toLocaleTimeString("en", {
          hour: "numeric",
          minute: "2-digit",
        })}`}
    </time>
  );
}
