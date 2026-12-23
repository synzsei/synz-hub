import type { Email } from "../email.ts";

type Recipient = { name: string; email: string };

export function verificationEmail(user: Recipient, url: string): Email {
  return {
    to: user.email,
    subject: "Verify your email for Synz Hub",
    text: `Hi ${user.name},

Open this link to verify your email and sign in to Synz Hub:

${url}

It works for one hour. If you didn't sign up, ignore this email and don't open the link.`,
  };
}

export function passwordResetEmail(user: Recipient, url: string): Email {
  return {
    to: user.email,
    subject: "Reset your Synz Hub password",
    text: `Hi ${user.name},

Open this link to choose a new password:

${url}

It works once, for one hour. If you didn't ask for this, ignore this email. Your password hasn't changed.`,
  };
}

export function alreadyRegisteredEmail(user: Recipient, appUrl: string): Email {
  return {
    to: user.email,
    subject: "You already have a Synz Hub account",
    text: `Hi ${user.name},

Someone tried to sign up for Synz Hub with this email, but you already have an account.

Sign in: ${appUrl}/sign-in
Forgot your password? ${appUrl}/forgot-password

If this wasn't you, you can ignore this email.`,
  };
}
