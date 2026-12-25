"use client";

import { MotionConfig } from "motion/react";

import { useMotionTime } from "@/lib/motion";

/**
 * Gives everything that Motion moves or fades the time decided in globals.css,
 * without overshoot. Motion's own setting for less motion would still let
 * things fade, but without any time nothing does.
 */
export function MotionSettings({ children }: { children: React.ReactNode }) {
  const time = useMotionTime();

  return (
    <MotionConfig
      transition={
        time === 0
          ? { duration: 0 }
          : { type: "spring", visualDuration: time / 1000, bounce: 0 }
      }
    >
      {children}
    </MotionConfig>
  );
}
