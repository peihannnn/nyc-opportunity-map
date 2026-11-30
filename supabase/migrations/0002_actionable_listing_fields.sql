ALTER TABLE "entries" ADD COLUMN "application_status" text DEFAULT 'Not confirmed' NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "deadline_type" text DEFAULT 'Not confirmed' NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "application_deadline" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "direct_next_step_url" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "schedule_summary" text DEFAULT 'Not confirmed' NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "delivery_format" text DEFAULT 'Not confirmed' NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "compensation_summary" text DEFAULT 'Not confirmed' NOT NULL;