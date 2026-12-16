CREATE TABLE "workout_swaps" (
	"workout_id" text NOT NULL,
	"from_exercise_id" text NOT NULL,
	"to_exercise_id" text NOT NULL,
	CONSTRAINT "workout_swaps_workout_id_from_exercise_id_pk" PRIMARY KEY("workout_id","from_exercise_id")
);
--> statement-breakpoint
ALTER TABLE "workout_swaps" ADD CONSTRAINT "workout_swaps_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_swaps" ADD CONSTRAINT "workout_swaps_from_exercise_id_exercises_id_fk" FOREIGN KEY ("from_exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_swaps" ADD CONSTRAINT "workout_swaps_to_exercise_id_exercises_id_fk" FOREIGN KEY ("to_exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;