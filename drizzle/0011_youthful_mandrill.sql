CREATE TABLE "sent_invitation" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"sender_id" uuid NOT NULL,
	"workspace_id" uuid,
	"invitation_id" uuid,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sent_invitation" ADD CONSTRAINT "sent_invitation_sender_id_user_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_invitation" ADD CONSTRAINT "sent_invitation_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_invitation" ADD CONSTRAINT "sent_invitation_invitation_id_invitation_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."invitation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sent_invitation_senderId_idx" ON "sent_invitation" USING btree ("sender_id");--> statement-breakpoint
CREATE INDEX "sent_invitation_workspaceId_idx" ON "sent_invitation" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "sent_invitation_invitationId_idx" ON "sent_invitation" USING btree ("invitation_id");