ALTER TABLE "project" ADD COLUMN "trashed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "trashed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "trashed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "trashed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "lost_category" text;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_trashed_by_id_user_id_fk" FOREIGN KEY ("trashed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_trashed_by_id_user_id_fk" FOREIGN KEY ("trashed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;