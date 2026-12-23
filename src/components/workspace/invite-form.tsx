"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { Form, Message, SelectField, TextField } from "@/components/form";
import { EMAIL_MAX_LENGTH, emailProblem } from "@/lib/invitation-rules";
import { type Role, roleNames } from "@/lib/permissions";
import { useChange } from "@/lib/use-change";

/** Invites someone by email. `choices` are the Roles the viewer can give. */
export function InviteForm({
  linkName,
  choices,
}: {
  linkName: string;
  choices: Role[];
}) {
  const router = useRouter();
  const invite = useChange("POST", `/api/workspaces/${linkName}/invitations`);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string>();
  // Next.js keeps this page after leaving it. Coming back, this is old news.
  useLayoutEffect(() => () => setSentTo(undefined), []);

  return (
    <Form
      submitLabel="Send Invitation"
      onSubmit={async ({ role }) => {
        setSentTo(undefined);
        const problem =
          emailProblem(email.trim()) ?? (await invite({ email, role }));
        // Also after a refusal: it may be saved even if its email wasn't sent.
        router.refresh();
        if (problem) return problem;
        setSentTo(email.trim());
        setEmail("");
      }}
    >
      {sentTo && <Message>The Invitation to {sentTo} is on its way.</Message>}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="off"
        maxLength={EMAIL_MAX_LENGTH}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <SelectField label="Role" name="role" defaultValue="contributor">
        {choices.map((role) => (
          <option key={role} value={role}>
            {roleNames[role]}
          </option>
        ))}
      </SelectField>
    </Form>
  );
}
