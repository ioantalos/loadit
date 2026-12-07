import * as z from 'zod/mini';

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const isoDate = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date.'));

const name = (max: number, label: string) =>
  z
    .string(`Please enter a ${label}.`)
    .check(z.trim(), z.minLength(1, `Please enter a ${label}.`), z.maxLength(max, `The ${label} is too long.`));

export const planExerciseInput = z.object({
  name: name(60, 'exercise name'),
  targetSets: z.int().check(z.minimum(1, 'At least 1 set.'), z.maximum(10, 'At most 10 sets.')),
  targetReps: z.int().check(z.minimum(1, 'At least 1 rep.'), z.maximum(100, 'At most 100 reps.')),
  targetWeight: z.nullable(z.number().check(z.gte(0, 'Weight cannot be negative.'), z.lte(1000, 'Weight is too high.'))),
});

export const planDayInput = z.object({
  weekday: z.int().check(z.minimum(0), z.maximum(6)),
  name: name(40, 'day name'),
  exercises: z
    .array(planExerciseInput)
    .check(z.minLength(1, 'Add at least one exercise.'), z.maxLength(20, 'At most 20 exercises per day.')),
});

export const planInput = z.object({
  name: name(60, 'plan name'),
  days: z
    .array(planDayInput)
    .check(
      z.minLength(1, 'Pick at least one training day.'),
      z.maxLength(7, 'A week has 7 days.'),
      z.refine((days) => new Set(days.map((d) => d.weekday)).size === days.length, 'Each weekday can be used once.'),
    ),
});

export const workoutStartInput = z.object({
  planDayId: z.nullable(z.string()),
  date: isoDate,
});

export const workoutSetInput = z.object({
  exerciseId: z.string(),
  setNumber: z.int().check(z.minimum(1), z.maximum(20)),
  reps: z.int().check(z.minimum(0, 'Reps cannot be negative.'), z.maximum(500, 'Too many reps.')),
  weight: z.number().check(z.gte(0, 'Weight cannot be negative.'), z.lte(1000, 'Weight is too high.')),
});

export const workoutSaveInput = z.object({
  sets: z.array(workoutSetInput).check(z.maxLength(300)),
  notes: z.optional(z.nullable(z.string().check(z.maxLength(1000)))),
});

export const workoutDurationInput = z.object({
  durationSec: z.int().check(z.minimum(60), z.maximum(24 * 3600)),
});

export type PlanInput = z.infer<typeof planInput>;
export type PlanDayInput = z.infer<typeof planDayInput>;
export type PlanExerciseInput = z.infer<typeof planExerciseInput>;
export type WorkoutStartInput = z.infer<typeof workoutStartInput>;
export type WorkoutSetInput = z.infer<typeof workoutSetInput>;
export type WorkoutSaveInput = z.infer<typeof workoutSaveInput>;
export type WorkoutDurationInput = z.infer<typeof workoutDurationInput>;
