import { useId } from "react";

import { SectionHeading } from "@/components/headings";
import { Card, CardContent } from "@/components/ui/card";

/** Everything on a page, or a part of it, in a roomy card. */
export function PageCard({ children }: { children: React.ReactNode }) {
  return (
    <Card className="max-w-4xl">
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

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
      <PageCard>
        <SectionHeading id={id}>{title}</SectionHeading>
        {children}
      </PageCard>
    </section>
  );
}
