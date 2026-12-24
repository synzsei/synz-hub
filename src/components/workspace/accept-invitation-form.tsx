"use client";

import { useRouter } from "next/navigation";

import { Form } from "@/components/form";
import { useChange } from "@/lib/use-change";

export function AcceptInvitationForm({
  id,
  linkName,
}: {
  id: string;
  linkName: string;
}) {
  const router = useRouter();
  const accept = useChange("POST", `/api/invitations/${id}/accept`);

  return (
    <Form
      submitLabel="Join Workspace"
      onSubmit={async () => {
        const problem = await accept({});
        if (problem) return problem;
        router.push(`/${linkName}`);
      }}
    />
  );
}
