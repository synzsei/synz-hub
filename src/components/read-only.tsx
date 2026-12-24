"use client";

import { createContext, useContext } from "react";

const Context = createContext(false);

/** Everything in an Archived Project: nothing can be changed or is Overdue. */
export function ReadOnly({
  isReadOnly,
  children,
}: {
  isReadOnly: boolean;
  children: React.ReactNode;
}) {
  return <Context value={isReadOnly}>{children}</Context>;
}

export const useIsReadOnly = () => useContext(Context);
