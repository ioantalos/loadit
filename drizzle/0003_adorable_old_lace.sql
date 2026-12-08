CREATE TYPE "public"."equipment" AS ENUM('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other');--> statement-breakpoint
CREATE TYPE "public"."muscle" AS ENUM('chest', 'lats', 'upper_back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves');--> statement-breakpoint
CREATE TABLE "exercise_catalog" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"primary_muscle" "muscle" NOT NULL,
	"secondary_muscles" "muscle"[] DEFAULT '{}'::muscle[] NOT NULL,
	"equipment" "equipment" NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_catalog_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "catalog_id" text;--> statement-breakpoint
ALTER TABLE "plan_exercises" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "exercise_catalog" ADD CONSTRAINT "exercise_catalog_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercise_catalog_name_unique" ON "exercise_catalog" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_catalog_id_exercise_catalog_id_fk" FOREIGN KEY ("catalog_id") REFERENCES "public"."exercise_catalog"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_user_catalog_unique" ON "exercises" USING btree ("user_id","catalog_id");