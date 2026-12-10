ALTER TABLE "exercise_catalog" ADD COLUMN "pair" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "exercise_catalog" SET "pair" = true WHERE "equipment" = 'dumbbell' AND "slug" NOT IN ('goblet-squat', 'dumbbell-overhead-triceps-extension');
