import { useId } from "react";

import { SectionHeading } from "@/components/headings";
import { Card, CardContent } from "@/components/ui/card";

/** One part of a page, such as of its settings, in a card with its name. */
export function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <Card className="max-w-4xl">
        <CardContent className="flex flex-col gap-4">
          <SectionHeading id={id}>{title}</SectionHeading>
          {children}
        </CardContent>
      </Card>
    </section>
  );
}
