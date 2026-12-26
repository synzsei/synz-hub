import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * Whether this is still what the server drew, so nothing listens yet. It never
 * is for something that's only added later, in the browser.
 */
export const useIsStarting = () =>
  useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
