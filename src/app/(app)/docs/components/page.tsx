import type { Metadata } from "next";

import { Showcase } from "./showcase";

export const metadata: Metadata = { title: "Components" };

/** Everything the app's screens are made of. It holds no one's data. */
export default function ComponentsPage() {
  return <Showcase />;
}
