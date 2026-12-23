import { appendFile } from "node:fs/promises";

import { Resend } from "resend";

import { currentEnvironment } from "./db/environment.ts";
import { reportProblem } from "./report-problem.ts";

export type Email = { to: string; subject: string; text: string };

/** Whether emails can be delivered. Outside production they're only printed. */
export function canSendEmail(): boolean {
  if (currentEnvironment() !== "production") return true;
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * Sends an email in production, and prints it everywhere else. Production must
 * never print one, because emails contain links that sign people in.
 */
export async function sendEmail(email: Email): Promise<void> {
  if (currentEnvironment() !== "production") {
    if (process.env.EMAIL_OUTBOX) {
      await appendFile(process.env.EMAIL_OUTBOX, `${JSON.stringify(email)}\n`);
    }
    console.log(
      `\n--- Email to ${email.to} ---\n${email.subject}\n\n${email.text}\n---\n`,
    );
    return;
  }

  try {
    await deliver(email);
  } catch (error) {
    reportProblem("Couldn't send an email:", error);
    throw error;
  }
}

async function deliver(email: Email): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new Error("Can't send email: set RESEND_API_KEY and EMAIL_FROM.");
  }

  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: EMAIL_FROM,
    ...email,
  });
  if (error) {
    throw new Error(`Resend refused "${email.subject}": ${error.message}`);
  }
}
