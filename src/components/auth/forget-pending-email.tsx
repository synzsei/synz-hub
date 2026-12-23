"use client";

import { useEffect } from "react";

import { forgetPendingEmail } from "./pending-email";

export function ForgetPendingEmail() {
  useEffect(forgetPendingEmail, []);
  return null;
}
