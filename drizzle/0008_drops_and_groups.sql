ALTER TABLE "plan_exercises" ADD COLUMN "drops" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_exercises" ADD COLUMN "linked_to_next" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD COLUMN "drop_index" integer DEFAULT 0 NOT NULL;