"use client";

import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

/** Extends the session when the app is opened, so active Users stay signed in. */
export function SessionRefresh() {
  useEffect(() => {
    authClient.getSession().catch(() => {});
  }, []);
  return null;
}
